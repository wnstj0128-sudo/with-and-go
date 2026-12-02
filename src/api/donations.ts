import { callFlow, contractError, readContract } from './flows';
import type { Row } from './flows';
import { notifyDataChanged } from './changeSignal';
import { assigneeStaff, donorOrganizations, shipDestinations } from './organizations';
import { command, queryStaff } from './staffFlows';
import { donation as donationParser, donationPage, isUuid, marketListing } from './staffDto';
import { FlowError } from './flows';
import type {
  AllocationInput,
  Donation,
  DonationPage,
  DonationStatus,
  DistributionInput,
  MarketListing,
  NewDonationInput,
  StorageType,
} from './types';
import { ownWarehouses } from './warehouses';
import { CANCEL_DEFAULT, CANCEL_PREFIX } from './types';

export { getAiSummary, requestAiReview } from './donationFlows';

const REJECT_REASON_MAX = 1000;
const PAGE = 200;
const MAX_PAGES = 25;
const CHANGED_MESSAGE = '조회 중 접수 목록이 변경됐거나 일부 데이터가 누락됐어요. 다시 불러와 주세요.';

const daysUntil = (date: string) => Math.floor((new Date(`${date}T23:59:59+09:00`).getTime() - Date.now()) / 86400000);
const isPosInt = (n: number) => Number.isInteger(n) && n >= 1;

export interface DonationFilter {
  status?: DonationStatus[];
  storageType?: StorageType;
  donorOrgId?: string;
  q?: string;
}

async function fetchDonationPage(filter: DonationFilter, limit: number, offset: number): Promise<DonationPage> {
  const payload: Row = { limit, offset };
  if (filter.status?.length) payload.status = filter.status;
  if (filter.storageType) payload.storageType = filter.storageType;
  if (filter.donorOrgId) payload.donorOrgId = filter.donorOrgId;
  const q = filter.q?.trim();
  if (q) payload.q = q;
  return queryStaff('donations', payload, donationPage);
}

/** 조건에 맞는 접수를 쪽 단위로 끝까지 읽는다. total은 서버가 센 조건 전체 건수다. 쪽이 어긋나면 부분 결과를 돌려주지 않고 오류로 처리한다. */
export async function loadAllDonations(filter: DonationFilter = {}): Promise<{ items: Donation[]; total: number }> {
  const items: Donation[] = [];
  const seen = new Set<string>();
  let total: number | null = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const offset = items.length;
    const page = await fetchDonationPage(filter, PAGE, offset);
    if (total === null) total = page.total;
    else if (page.total !== total) throw contractError(CHANGED_MESSAGE);
    if (page.limit !== PAGE || page.offset !== offset) throw contractError(CHANGED_MESSAGE);
    if (page.items.length !== Math.min(PAGE, total - offset)) throw contractError(CHANGED_MESSAGE);
    for (const d of page.items) {
      if (seen.has(d.id)) throw contractError(CHANGED_MESSAGE);
      seen.add(d.id);
      items.push(d);
    }
    if (items.length === total) return { items, total };
  }
  throw contractError(`접수가 ${total ?? 0}건이라 한 번에 불러올 수 있는 범위(${PAGE * MAX_PAGES}건)를 넘어요.`);
}

// 서버 정렬(생성 시각 내림차순)을 그대로 따른다.
export async function listDonations(filter: DonationFilter = {}): Promise<Donation[]> {
  return (await loadAllDonations(filter)).items;
}

/** 상세 한 건. 배정·전달 내역이 모두 들어 있어 따로 호출하지 않는다. */
export async function getDonation(id: string): Promise<Donation> {
  if (!isUuid(id)) throw new FlowError('올바른 접수 주소가 아니에요.', 'not_found', 404, true);
  const page = await queryStaff('donations', { donationId: id }, donationPage);
  if (page.total !== 1 || page.items.length !== 1 || page.limit !== 1 || page.offset !== 0) {
    throw contractError(`donations 단건 응답이 total 1·limit 1·offset 0이 아니에요. (total ${page.total}, items ${page.items.length})`);
  }
  if (page.items[0].id !== id) throw contractError('요청한 접수와 다른 접수 건의 데이터가 돌아왔어요.');
  return page.items[0];
}

/** 실무자가 기부 업체를 대신해 접수를 등록한다. AI 검토는 자동으로 실행하지 않는다. */
export async function createDonation(input: NewDonationInput): Promise<Donation> {
  const text = (v: string, label: string) => {
    if (!v.trim()) throw new Error(`${label}을(를) 입력해 주세요.`);
    return v.trim();
  };
  const payload: Row = {
    donorOrgId: input.donorOrgId,
    productId: input.productId,
    itemName: text(input.itemName, '품목 이름'),
    category: text(input.category, '분류'),
    storageType: input.storageType,
    quantity: input.quantity,
    unit: text(input.unit, '단위'),
    perBox: input.perBox,
    expiryDate: input.expiryDate,
    pickupAddress: text(input.pickupAddress, '수거 장소'),
    pickupFrom: input.pickupFrom,
    pickupTo: input.pickupTo,
    memo: input.memo.trim() || null,
  };
  if (!isPosInt(input.quantity) || !isPosInt(input.perBox)) throw new Error('수량과 박스당 수량은 1 이상의 정수여야 해요.');
  if (Date.parse(input.pickupTo) <= Date.parse(input.pickupFrom)) throw new Error('수거 종료 시각은 시작 시각보다 늦어야 해요.');
  return command('donation_create', payload, donationParser, (refs) => {
    if (!donorOrganizations(refs).some((o) => o.id === input.donorOrgId)) throw new Error('등록된 기부 업체를 다시 선택해 주세요.');
    if (input.productId && !refs.products.some((p) => p.id === input.productId)) throw new Error('등록된 품목을 다시 선택해 주세요.');
  });
}

/** 배정 확정. 예약·운송·장터 게시·접수 상태 변경은 서버가 한 번에 처리한다. */
export async function confirmAllocation(d: Donation, assigneeUserId: string, inputs: AllocationInput[]): Promise<Donation> {
  if (!inputs.length) throw new Error('배정 내역이 비어 있어요.');
  const payload: Row = {
    donationId: d.id,
    assigneeUserId,
    allocations: inputs.map((i) => ({
      kind: i.kind,
      quantity: i.quantity,
      zoneId: i.zoneId,
      destinationOrgId: i.destinationOrgId,
      vehicleId: i.vehicleId,
      scheduledAt: i.scheduledAt,
    })),
  };
  return command('allocation_confirm', payload, donationParser, (refs) => {
    if (d.status !== 'received') throw new Error('접수 상태의 기부만 배정할 수 있어요.');
    if (!assigneeStaff(refs).some((s) => s.id === assigneeUserId)) throw new Error('담당 실무자를 다시 선택해 주세요.');
    if (inputs.some((i) => !isPosInt(i.quantity))) throw new Error('배정 수량은 1 이상의 정수여야 해요.');
    if (inputs.reduce((s, i) => s + i.quantity, 0) > d.quantity) throw new Error('배정 합계가 기부 수량을 넘어요.');
    const zones = ownWarehouses(refs).flatMap((w) => w.zones);
    const dests = shipDestinations(refs);
    for (const i of inputs) {
      if (i.kind === 'store') {
        const z = zones.find((x) => x.id === i.zoneId);
        if (!z) throw new Error('우리 기관의 보관 구역을 다시 선택해 주세요.');
        if (z.storageType !== d.storageType) throw new Error('보관 유형이 맞는 구역을 선택해 주세요.');
      } else if (i.kind === 'ship') {
        if (!dests.some((o) => o.id === i.destinationOrgId)) throw new Error('도착 기관을 다시 선택해 주세요.');
        const v = refs.vehicles.find((x) => x.id === i.vehicleId);
        if (!v || !v.supports.includes(d.storageType)) throw new Error('보관 유형을 실을 수 있는 차량을 선택해 주세요.');
        if (!i.scheduledAt || Number.isNaN(Date.parse(i.scheduledAt))) throw new Error('운송 일시를 입력해 주세요.');
      }
    }
  });
}

export async function rejectDonation(id: string, reason: string): Promise<Donation> {
  const rejectReason = reason.trim();
  if (!id) throw new Error('반려할 접수를 찾을 수 없어요.');
  if (!rejectReason) throw new Error('반려 사유를 입력해 주세요.');
  if (rejectReason.length > REJECT_REASON_MAX) throw new Error(`반려 사유는 ${REJECT_REASON_MAX}자 이내로 입력해 주세요.`);

  // 저장: /dona-reject  입력 {donation_id, reject_reason}  →  성공 {donation_id, status:'rejected', reject_reason, updated_at}
  // 실패는 callFlow가 401·403·404·409·500 등을 구분해 던진다. 어떤 경우에도 로컬 데이터로 대체하지 않는다.
  const body = await callFlow('/dona-reject', { donation_id: id, reject_reason: rejectReason });
  const saved = readContract(body, '/dona-reject', ['donation_id', 'status', 'reject_reason', 'updated_at']);
  if (saved.donation_id !== id) throw contractError('/dona-reject 응답이 요청한 접수와 다른 접수 건의 것이에요.');
  if (saved.status !== 'rejected') throw contractError(`/dona-reject 응답의 status가 rejected가 아니에요: ${String(saved.status)}`);
  if (typeof saved.reject_reason !== 'string' || !saved.reject_reason.trim()) {
    throw contractError('/dona-reject 응답의 reject_reason이 비어 있거나 문자열이 아니에요.');
  }
  if (typeof saved.updated_at !== 'string' || Number.isNaN(Date.parse(saved.updated_at))) {
    throw contractError('/dona-reject 응답의 updated_at이 날짜·시각 형식이 아니에요.');
  }

  // 저장은 끝났다. 화면에는 서버의 실제 상세를 다시 읽어 돌려준다.
  notifyDataChanged();
  try {
    return await getDonation(id);
  } catch (e) {
    throw new Error(`반려는 저장됐지만 최신 상세를 불러오지 못했어요. 새로고침해 주세요. (${e instanceof Error ? e.message : '알 수 없는 오류'})`);
  }
}

/**
 * 기부자가 접수 상태의 자기 기부를 취소한다. 별도 취소 명령이 아직 없어 /dona-reject로 저장하고,
 * 사유 앞에 표식을 붙여 직원의 반려와 구분한다. 담당자가 배정을 시작한 건은 취소할 수 없다.
 */
export async function cancelDonation(id: string, reason: string): Promise<Donation> {
  const current = await getDonation(id);
  if (current.status !== 'received' || current.allocations.length > 0) {
    throw new Error('이미 담당자가 처리를 시작해서 취소할 수 없어요. 담당자에게 문의해 주세요.');
  }
  return rejectDonation(id, `${CANCEL_PREFIX} ${reason.trim() || CANCEL_DEFAULT}`);
}

/** 전량을 장터에 올린다. 일부만 올릴 때는 배정 확정(market 배정)을 쓴다. */
export async function publishToMarket(donationId: string, reason: string): Promise<MarketListing> {
  const why = reason.trim();
  if (!why) throw new Error('장터에 올리는 사유를 입력해 주세요.');
  return command('market_publish', { donationId, reason: why }, marketListing);
}

export async function withdrawFromMarket(donationId: string): Promise<Donation> {
  return command('market_withdraw', { donationId }, donationParser);
}

/** 창고 입고 완료. 예약·적재량·재고 lot·배정 완료는 서버가 한 번에 처리한다. */
export async function receiveStock(donationId: string, allocationId: string, actualQuantity: number, note: string): Promise<Donation> {
  if (!isPosInt(actualQuantity)) throw new Error('실제 수량은 1 이상의 정수여야 해요.');
  return command('stock_receive', { donationId, allocationId, actualQuantity, note: note.trim() || null }, donationParser);
}

/** 받는 분들께 전달한 기록. 재고·공간 차감은 서버가 처리한다. */
export async function recordDistribution(donationId: string, input: DistributionInput): Promise<Donation> {
  if (!isPosInt(input.quantity)) throw new Error('전달 수량은 1 이상의 정수여야 해요.');
  if (!isPosInt(input.recipients)) throw new Error('받는 인원은 1명 이상의 정수여야 해요.');
  return command(
    'distribution_record',
    { donationId, allocationId: input.allocationId, programId: input.programId, quantity: input.quantity, recipients: input.recipients },
    donationParser,
    (refs) => {
      if (!refs.programs.some((p) => p.id === input.programId)) throw new Error('나눔 사업을 다시 선택해 주세요.');
    },
  );
}

export interface AttentionItem {
  id: string;
  donationId: string;
  tone: 'error' | 'warning';
  title: string;
  detail: string;
}

export interface DonationStats {
  /** 서버가 알려준 전체 접수 건수 */
  total: number;
  byStatus: Record<DonationStatus, number>;
  expiringSoon: number;
  // 접수·배정·실제 처리는 서로 다른 값이다 (박스 기준).
  flow: { receivedBoxes: number; assignedBoxes: number; doneBoxes: number };
  attention: AttentionItem[];
}

// 전체 접수를 모두 읽은 결과로만 계산한다. 첫 쪽만으로 전체 통계처럼 보이게 하지 않는다.
export function summarizeDonations(items: Donation[], total: number): DonationStats {
  const byStatus: Record<DonationStatus, number> = {
    received: 0, accepted: 0, in_progress: 0, stored: 0, completed: 0, market: 0, claimed: 0, rejected: 0,
  };
  let expiringSoon = 0;
  const flow = { receivedBoxes: 0, assignedBoxes: 0, doneBoxes: 0 };
  const attention: AttentionItem[] = [];
  for (const d of items) {
    byStatus[d.status] += 1;
    const open = d.status === 'received' || d.status === 'accepted' || d.status === 'in_progress';
    const left = daysUntil(d.expiryDate);
    if (open && left <= 3) {
      expiringSoon += 1;
      attention.push({
        id: `exp-${d.id}`,
        donationId: d.id,
        tone: 'error',
        title: `${d.itemName} · ${d.donorName}`,
        detail: left <= 0 ? '소비기한이 오늘까지예요' : `소비기한 D-${left}`,
      });
    }
    if (d.status !== 'rejected') flow.receivedBoxes += d.boxes;
    for (const a of d.allocations) {
      if (a.kind === 'market') continue;
      flow.assignedBoxes += a.boxes;
      if (a.status === 'done' && a.actualQuantity !== null) flow.doneBoxes += Math.ceil(a.actualQuantity / d.perBox);
    }
  }
  return { total, byStatus, expiringSoon, flow, attention };
}
