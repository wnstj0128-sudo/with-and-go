import { callFlow, contractError, FlowError, httpError, isObj, unwrapEnd } from './flows';
import type { Row } from './flows';
import { arr, dateOnly, donationStatus, iso, isUuid, maybe, nonNegInt, obj, oneOf, posInt, product, shipmentStatus, storageType, str, uuid } from './staffDto';
import type { P } from './staffDto';
import type { AllocationKind, DonationStatus, Product, ShipmentStatus, StorageType } from './types';

// 로그인한 개인 기부자용 API. 직원용(/sql-query, /sql-save, Donation)과 DTO를 섞지 않는다.
//   /donor-query  {action, payload}  references · my_donations · donation_detail
//   /donor-save   {action, payload}  donation_create (payload에 requestId UUID 필수)
// 응답은 END 노드 값 {ok:true, data}. 개인 ID는 서버가 로그인 정보로 정하므로 요청에 담지 않는다.

const QUERY = '/donor-query';
const SAVE = '/donor-save';
const NOT_READY = '개인 기부 데이터 연결이 아직 준비되지 않았어요. 관리자에게 연결 상태를 확인해 주세요.';
const CHANGED = '조회 중 접수 목록이 변경됐거나 일부 데이터가 누락됐어요. 다시 불러와 주세요.';
const PAGE = 200;
const MAX_PAGES = 25;

export interface DonorProfile {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

export interface RecipientOrg {
  id: string;
  name: string;
  type: string;
  address: string;
  publicContactPhone: string | null;
}

export interface DonorReferences {
  currentDonor: DonorProfile;
  recipientOrganizations: RecipientOrg[];
  products: Product[];
}

export interface PersonalAllocation {
  id: string;
  kind: AllocationKind;
  quantity: number;
  actualQuantity: number | null;
  status: 'planned' | 'done';
  destinationOrgId: string | null;
  destination: string | null;
  doneAt: string | null;
}

export interface PersonalShipment {
  id: string;
  allocationId: string;
  status: ShipmentStatus;
  scheduledAt: string;
}

export interface PersonalDistribution {
  id: string;
  allocationId: string;
  orgName: string;
  quantity: number;
  at: string;
}

export interface PersonalDonation {
  id: string;
  code: string;
  receivingOrgId: string;
  receivingOrgName: string;
  itemName: string;
  category: string;
  storageType: StorageType;
  quantity: number;
  unit: string;
  perBox: number;
  expiryDate: string;
  pickupAddress: string;
  pickupFrom: string;
  pickupTo: string;
  memo: string | null;
  status: DonationStatus;
  rejectReason: string | null;
  allocations: PersonalAllocation[];
  shipments: PersonalShipment[];
  distributions: PersonalDistribution[];
  createdAt: string;
  updatedAt: string;
}

interface MyDonationPage {
  items: PersonalDonation[];
  total: number;
  limit: number;
  offset: number;
}

export interface PersonalDonationInput {
  receivingOrgId: string;
  donorName: string;
  donorPhone: string;
  productId: string | null;
  itemName: string;
  category: string;
  storageType: StorageType;
  quantity: number;
  unit: string;
  perBox: number;
  expiryDate: string;
  pickupAddress: string;
  pickupFrom: string;
  pickupTo: string;
  memo: string;
}

export interface DonationReceipt {
  id: string;
  code: string;
  receivingOrgId: string;
  receivingOrgName: string;
  status: DonationStatus;
  createdAt: string;
}

const donorProfile = obj<DonorProfile>({ id: uuid, name: str, phone: maybe(str), email: maybe(str) });
const recipientOrg = obj<RecipientOrg>({ id: uuid, name: str, type: str, address: str, publicContactPhone: maybe(str) });
const donorReferences = obj<DonorReferences>({
  currentDonor: donorProfile,
  recipientOrganizations: arr(recipientOrg),
  products: arr(product),
});

const personalAllocation = obj<PersonalAllocation>({
  id: uuid,
  kind: oneOf(['store', 'ship', 'market'] as const),
  quantity: posInt,
  actualQuantity: maybe(nonNegInt),
  status: oneOf(['planned', 'done'] as const),
  destinationOrgId: maybe(uuid),
  destination: maybe(str),
  doneAt: maybe(iso),
});
const personalShipment = obj<PersonalShipment>({ id: uuid, allocationId: uuid, status: shipmentStatus, scheduledAt: iso });
const personalDistribution = obj<PersonalDistribution>({ id: uuid, allocationId: uuid, orgName: str, quantity: posInt, at: iso });

const personalDonation = obj<PersonalDonation>({
  id: uuid,
  code: str,
  receivingOrgId: uuid,
  receivingOrgName: str,
  itemName: str,
  category: str,
  storageType,
  quantity: posInt,
  unit: str,
  perBox: posInt,
  expiryDate: dateOnly,
  pickupAddress: str,
  pickupFrom: iso,
  pickupTo: iso,
  memo: maybe(str),
  status: donationStatus,
  rejectReason: maybe(str),
  allocations: arr(personalAllocation),
  shipments: arr(personalShipment),
  distributions: arr(personalDistribution),
  createdAt: iso,
  updatedAt: iso,
});

const myDonationPage = obj<MyDonationPage>({ items: arr(personalDonation), total: nonNegInt, limit: posInt, offset: nonNegInt });
const donationReceipt = obj<DonationReceipt>({
  id: uuid,
  code: str,
  receivingOrgId: uuid,
  receivingOrgName: str,
  status: donationStatus,
  createdAt: iso,
});

// 게이트웨이가 경로를 모른다고 답한 404만 연결 안내로 바꾼다. 다른 오류와 상태 코드는 그대로 둔다.
function notReady(e: unknown): unknown {
  if (e instanceof FlowError && e.kind === 'not_found' && e.message === 'route not found') {
    return new FlowError(NOT_READY, 'not_found', 404, true);
  }
  return e;
}

async function send(path: typeof QUERY | typeof SAVE, action: string, payload: Row): Promise<unknown> {
  try {
    const raw = await callFlow(path, { action, payload });
    const body = unwrapEnd(raw, path, 'ok/data', (n) => typeof n.ok === 'boolean');
    if (body.ok === false) {
      const e = isObj(body.error) ? body.error : {};
      const status = typeof e.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
      throw httpError(path, status, body);
    }
    if (body.ok !== true || !('data' in body)) {
      throw contractError(`${path} (${action}) 응답에 ok:true와 data가 없어요. (응답 최상위 키: ${Object.keys(body).join(', ') || '없음'})`);
    }
    return body.data;
  } catch (e) {
    throw notReady(e);
  }
}

function parseAs<T>(action: string, data: unknown, parse: P<T>): T {
  try {
    return parse(data, 'data');
  } catch (e) {
    if (e instanceof FlowError && e.kind === 'contract') throw contractError(`${action} 응답이 계약과 달라요. ${e.message}`);
    throw e;
  }
}

async function queryDonor<T>(action: 'references' | 'my_donations' | 'donation_detail', payload: Row, parse: P<T>): Promise<T> {
  return parseAs(action, await send(QUERY, action, payload), parse);
}

/** 공유 캐시 없이 매번 새로 읽는다. 로그인한 기부자 본인 정보와 기부받을 기관·품목이 들어 있다. */
export function fetchDonorReferences(): Promise<DonorReferences> {
  return queryDonor('references', {}, donorReferences);
}

/** 로그인한 개인의 접수 전체. 쪽이 어긋나거나 중복이 있으면 부분 결과를 돌려주지 않고 오류로 처리한다. */
export async function listMyDonations(): Promise<PersonalDonation[]> {
  const items: PersonalDonation[] = [];
  const seen = new Set<string>();
  let total: number | null = null;
  for (let i = 0; i < MAX_PAGES; i++) {
    const offset = items.length;
    const page = await queryDonor('my_donations', { limit: PAGE, offset }, myDonationPage);
    if (total === null) total = page.total;
    else if (page.total !== total) throw contractError(CHANGED);
    if (page.limit !== PAGE || page.offset !== offset) throw contractError(CHANGED);
    if (page.items.length !== Math.min(PAGE, total - offset)) throw contractError(CHANGED);
    for (const d of page.items) {
      if (seen.has(d.id)) throw contractError(CHANGED);
      seen.add(d.id);
      items.push(d);
    }
    if (items.length === total) return items;
  }
  throw contractError(`접수가 ${total ?? 0}건이라 한 번에 불러올 수 있는 범위(${PAGE * MAX_PAGES}건)를 넘어요.`);
}

export async function getMyDonation(id: string): Promise<PersonalDonation> {
  if (!isUuid(id)) throw new FlowError('올바른 접수 주소가 아니에요.', 'not_found', 404, true);
  const d = await queryDonor('donation_detail', { donationId: id }, personalDonation);
  if (d.id !== id) throw contractError('요청한 접수와 다른 접수 건의 데이터가 돌아왔어요.');
  return d;
}

// ── requestId: 같은 기부자·같은 내용의 재시도는 같은 ID를 쓰고, 성공하거나 서버가 분명히 거절하면 지운다.
function newUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const pending = new Map<string, string>();
const running = new Map<string, Promise<DonationReceipt>>();

// 서버가 거절한 것이 분명한 실패만 ID를 버린다. 네트워크·서버·응답 형식 오류·409는 결과가 불확실하므로 같은 ID로 다시 보낸다.
function isDefinite(e: unknown): boolean {
  if (!(e instanceof FlowError)) return false;
  return e.kind === 'request' || e.kind === 'auth' || e.kind === 'forbidden' || e.kind === 'not_found' || (e.kind === 'server' && e.status === 422);
}

const isPosInt = (n: number) => Number.isInteger(n) && n >= 1;

/** 개인이 선택한 기관에 기부를 접수한다. 접수는 수령 확정이 아니며, AI 검토는 실행하지 않는다. */
export async function createPersonalDonation(input: PersonalDonationInput): Promise<DonationReceipt> {
  const text = (v: string, label: string) => {
    if (!v.trim()) throw new Error(`${label}을(를) 입력해 주세요.`);
    return v.trim();
  };
  const payload: Row = {
    receivingOrgId: input.receivingOrgId,
    donorName: text(input.donorName, '기부자 이름'),
    donorPhone: text(input.donorPhone, '연락처'),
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
  if (!isUuid(input.receivingOrgId)) throw new Error('기부받을 기관을 다시 선택해 주세요.');
  if (!isPosInt(input.quantity) || !isPosInt(input.perBox)) throw new Error('수량과 박스당 수량은 1 이상의 정수여야 해요.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate)) throw new Error('소비기한을 날짜 형식으로 입력해 주세요.');
  if (Date.parse(input.pickupTo) <= Date.parse(input.pickupFrom)) throw new Error('수거 종료 시각은 시작 시각보다 늦어야 해요.');

  // 저장 전에 새로 읽은 기준 데이터로 선택한 기관과 품목이 아직 유효한지 확인한다.
  const refs = await fetchDonorReferences();
  if (!refs.recipientOrganizations.some((o) => o.id === input.receivingOrgId)) throw new Error('기부받을 기관을 다시 선택해 주세요.');
  if (input.productId && !refs.products.some((p) => p.id === input.productId)) throw new Error('등록된 품목을 다시 선택해 주세요.');

  const key = `${refs.currentDonor.id}|donation_create|${stable(payload)}`;
  const same = running.get(key);
  if (same) return same;
  const requestId = pending.get(key) ?? newUuid();
  pending.set(key, requestId);
  const run = (async () => {
    try {
      const receipt = parseAs('donation_create', await send(SAVE, 'donation_create', { ...payload, requestId }), donationReceipt);
      pending.delete(key);
      if (receipt.receivingOrgId !== input.receivingOrgId) {
        throw contractError('donation_create 응답의 receivingOrgId가 요청한 기관과 달라요.');
      }
      return receipt;
    } catch (e) {
      if (isDefinite(e)) pending.delete(key);
      throw e;
    } finally {
      running.delete(key);
    }
  })();
  running.set(key, run);
  return run;
}

/** 서버가 본인 접수인지 확인한다. 직원 반려 API는 사용하지 않는다. */
export async function cancelPersonalDonation(id: string, reason: string): Promise<PersonalDonation> {
  if (!isUuid(id)) throw new Error('접수 ID를 확인해 주세요.');
  const trimmed = reason.trim();
  if (trimmed.length > 200) throw new Error('취소 사유는 200자 이내로 입력해 주세요.');
  const d = parseAs('donation_cancel', await send(SAVE, 'donation_cancel', { requestId: newUuid(), donationId: id, reason: trimmed }), personalDonation);
  if (d.id !== id) throw contractError('취소 결과가 요청한 접수와 달라요.');
  return d;
}
