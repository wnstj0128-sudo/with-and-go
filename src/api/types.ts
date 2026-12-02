export type StorageType = 'ambient' | 'cold' | 'frozen';
export const STORAGE_TYPES: StorageType[] = ['ambient', 'cold', 'frozen'];
export const STORAGE_LABEL: Record<StorageType, string> = { ambient: '상온', cold: '냉장', frozen: '냉동' };

export type OrgType = 'donor_company' | 'food_bank' | 'welfare_center' | 'meal_center' | 'logistics' | 'childcare' | 'senior_center';
export const ORG_TYPE_LABEL: Record<OrgType, string> = {
  donor_company: '기부 기업',
  food_bank: '푸드뱅크',
  welfare_center: '복지관',
  meal_center: '급식소',
  logistics: '물류',
  childcare: '보육원',
  senior_center: '노인복지관',
};

export interface Organization {
  id: string;
  name: string;
  type: OrgType;
  address: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string | null;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  storageType: StorageType;
  unit: string;
  perBox: number;
}

export type StaffRole = 'admin' | 'field_worker' | 'driver' | 'partner';
export const STAFF_ROLE_LABEL: Record<StaffRole, string> = {
  admin: '운영 담당',
  field_worker: '현장 실무자',
  driver: '운전 담당',
  partner: '협력 담당',
};

export interface Staff {
  id: string;
  orgId: string;
  name: string;
  phone: string;
  role: StaffRole;
  active: boolean;
}

/** @deprecated 이전 접수 데이터 호환용. 현재 접수·배정 절차에서 사용하지 않는다. */
export type ReviewStatus = 'unchecked' | 'ok' | 'fail';
export const REVIEW_LABEL: Record<ReviewStatus, string> = { unchecked: '검토 필요', ok: '적합', fail: '부적합' };

export interface Review {
  status: ReviewStatus;
  by: string | null;
  at: string | null;
  reason: string | null;
}

export type DonationStatus =
  | 'received'
  | 'accepted'
  | 'in_progress'
  | 'stored'
  | 'completed'
  | 'market'
  | 'claimed'
  | 'rejected';

export const DONATION_STATUS_LABEL: Record<DonationStatus, string> = {
  received: '접수',
  accepted: '배정 완료',
  in_progress: '처리 중',
  stored: '보관 중',
  completed: '완료',
  market: '장터 등록',
  claimed: '장터 양도',
  rejected: '반려',
};

export interface AiSummary {
  state: 'pending' | 'ready' | 'failed' | 'waiting';
  text: string;
  source: 'sample' | 'flow';
  generatedAt: string | null;
  /** AI 서비스가 제안하는 결정. 관리자의 수락·반려 동작과 독립적이다. */
  recommendation?: 'accept' | 'hold' | 'reject' | 'market';
}

export type AllocationKind = 'store' | 'ship' | 'market';
export const ALLOCATION_LABEL: Record<AllocationKind, string> = { store: '보관', ship: '운송', market: '장터' };

export interface Allocation {
  id: string;
  kind: AllocationKind;
  zoneId: string | null;
  warehouseName: string | null;
  destination: string | null;
  destinationOrgId: string | null;
  vehicleId: string | null;
  quantity: number;
  boxes: number;
  actualQuantity: number | null;
  status: 'planned' | 'done';
  assignee: string | null;
  assigneeUserId: string | null;
  doneAt: string | null;
  note: string | null;
  /** 서버가 계산한 실제 잔량. planned·장터는 0, 보관은 lot 잔량 합(없으면 null=미확인), 운송은 실제량−전달 합. */
  remainingQuantity: number | null;
}

export interface AllocationInput {
  kind: AllocationKind;
  quantity: number;
  zoneId: string | null;
  destinationOrgId: string | null;
  vehicleId: string | null;
  scheduledAt: string | null;
}

export interface Donation {
  id: string;
  code: string;
  /** 기업 대리 접수일 때의 기부 업체. 개인이 직접 접수한 건은 null이다. */
  donorOrgId: string | null;
  /** 개인이 직접 접수한 건의 기부자. 기업 접수이거나 응답에 아직 없으면 null이다. */
  donorPersonId: string | null;
  /** 개인 기부에서 기부를 받을 기관. 기업 접수이거나 응답에 아직 없으면 null이다. */
  receivingOrgId: string | null;
  receivingOrgName: string | null;
  donorName: string;
  donorContact: string;
  donorPhone: string;
  donorEmail: string | null;
  itemName: string;
  category: string;
  storageType: StorageType;
  quantity: number;
  unit: string;
  perBox: number;
  boxes: number;
  expiryDate: string;
  pickupAddress: string;
  pickupFrom: string;
  pickupTo: string;
  memo: string | null;
  status: DonationStatus;
  rejectReason: string | null;
  /** @deprecated 기존 데이터 호환용이며 배정 조건으로 사용하지 않는다. */
  review: Review;
  aiSummary: AiSummary;
  allocations: Allocation[];
  distributions: Distribution[];
  createdAt: string;
  updatedAt: string;
  /** 원수량 − 배정 합계. 배정되지 않은 수량은 완료로 보지 않는다. */
  unallocatedQuantity: number;
}

export interface DonationPage {
  items: Donation[];
  total: number;
  limit: number;
  offset: number;
}

export interface NewDonationInput {
  donorOrgId: string;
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

export interface Zone {
  id: string;
  warehouseId: string;
  storageType: StorageType;
  capacityBoxes: number;
  usedBoxes: number;
  reservedBoxes: number;
  tempRange: string;
  updatedAt: string;
  updatedBy: string | null;
}

export interface Warehouse {
  id: string;
  orgId: string;
  name: string;
  orgName: string;
  address: string;
  managerName: string;
  managerRole: string;
  managerPhone: string;
  managerEmail: string | null;
  openHours: string;
  zones: Zone[];
}

export type AdjustKind = 'audit' | 'loss';
export const ADJUST_LABEL: Record<AdjustKind, string> = { audit: '공간 실사', loss: '폐기·손실' };

export interface Adjustment {
  id: string;
  zoneId: string;
  warehouseName: string;
  storageType: StorageType;
  kind: AdjustKind;
  before: number;
  after: number;
  reason: string;
  by: string | null;
  at: string;
}

export interface AdjustmentPage {
  items: Adjustment[];
  /** 서버가 집계한 전체 폐기·손실 박스 수 */
  lossBoxes: number;
}

/** 구역에 실제로 놓여 있는 품목 재고(lot). quantity는 현재 실제 품목 잔량이다. */
export interface InventoryLot {
  id: string;
  zoneId: string;
  warehouseId: string;
  warehouseName: string;
  donationId: string;
  allocationId: string;
  code: string;
  itemName: string;
  storageType: StorageType;
  quantity: number;
  unit: string;
  perBox: number;
  boxes: number;
  expiryDate: string;
  createdAt: string;
}

export interface PlacementSuggestion {
  assignments: { warehouseName: string; zoneId: string; boxes: number; quantity: number }[];
  unplacedBoxes: number;
}

export interface CapacitySummary {
  storageType: StorageType;
  capacity: number;
  used: number;
  reserved: number;
  free: number;
  warehouses: number;
}

export interface Vehicle {
  id: string;
  plate: string;
  label: string;
  supports: StorageType[];
  capacityBoxes: number;
  driverName: string | null;
  driverPhone: string | null;
  orgName: string;
}

export type ShipmentStatus = 'scheduled' | 'picked_up' | 'in_transit' | 'delivered';
export const SHIPMENT_FLOW: ShipmentStatus[] = ['scheduled', 'picked_up', 'in_transit', 'delivered'];
export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  scheduled: '배차 대기',
  picked_up: '수거 완료',
  in_transit: '운송 중',
  delivered: '인계 완료',
};
export const SHIPMENT_NEXT_ACTION: Record<ShipmentStatus, string> = {
  scheduled: '수거 완료 기록',
  picked_up: '운송 시작',
  in_transit: '인계 완료 기록',
  delivered: '인계 수량 다시 저장',
};

export interface ShipmentEvent {
  status: ShipmentStatus;
  note: string | null;
  at: string;
  by: string | null;
}

export interface Shipment {
  id: string;
  donationId: string;
  allocationId: string;
  code: string;
  itemName: string;
  storageType: StorageType;
  boxes: number;
  quantity: number;
  fromAddress: string;
  toName: string;
  vehicleId: string;
  plate: string;
  driverName: string | null;
  driverPhone: string | null;
  status: ShipmentStatus;
  scheduledAt: string;
  events: ShipmentEvent[];
}

export interface MarketListing {
  id: string;
  postedByOrgId: string;
  donationId: string;
  allocationId: string | null;
  code: string;
  itemName: string;
  storageType: StorageType;
  quantity: number;
  unit: string;
  boxes: number;
  expiryDate: string;
  pickupAddress: string;
  reason: string;
  status: 'open' | 'claimed' | 'withdrawn';
  postedAt: string;
  claimedOrgId: string | null;
  claimedCompany: string | null;
  claimedContact: string | null;
  claimedPhone: string | null;
  claimedAt: string | null;
}

export interface ListingClaim {
  orgId: string;
}

// 이용자에게 나누는 사업. 받는 사람의 개인 정보는 저장하지 않고 인원 수만 집계한다.
export interface Program {
  id: string;
  orgId: string;
  orgName: string;
  name: string;
  group: string;
}

export interface Distribution {
  id: string;
  allocationId: string;
  programId: string;
  orgName: string;
  programName: string;
  recipientGroup: string;
  recipients: number;
  quantity: number;
  by: string | null;
  at: string;
}

export interface DistributionInput {
  allocationId: string;
  programId: string;
  quantity: number;
  recipients: number;
}

// 우리 기관이 물품을 보낼 수 있는 전달 기관. weeklyBoxes는 주간 수용 지침이며 확정 수령량이나 남은 수량이 아니다.
// null은 미확인, 0은 받을 수 없음으로 서로 다르다.
export interface Partner {
  org: Organization;
  groups: string[];
  weeklyBoxes: Record<StorageType, number | null>;
}

// 이용자에게 실제로 배분된 수량. allocationId를 주면 그 배정분만 센다.
export const distributedOf = (d: Pick<Donation, 'distributions'>, allocationId?: string): number =>
  d.distributions.filter((g) => !allocationId || g.allocationId === allocationId).reduce((s, g) => s + g.quantity, 0);

// 창고 입고나 기관 인계가 끝나 이용자 배분을 기다리는 수량. 장터 물량은 가져간 업체가 관리하므로 뺀다.
export const arrivedOf = (d: Pick<Donation, 'allocations'>): number =>
  d.allocations.filter((a) => a.kind !== 'market' && a.status === 'done').reduce((s, a) => s + (a.actualQuantity ?? 0), 0);

// 한 배정에서 아직 이용자에게 나누지 않은 수량. 서버가 계산한 실제 잔량이며, 미확인(null)은 0으로 본다.
export const remainingOf = (a: Allocation): number => (a.kind === 'market' || a.status !== 'done' ? 0 : (a.remainingQuantity ?? 0));

export const CANCEL_PREFIX = '[기부자 취소]';
export const CANCEL_DEFAULT = '기부자가 접수를 취소했어요.';
export const isDonorCancelled = (d: Pick<Donation, 'status' | 'rejectReason'>): boolean =>
  d.status === 'rejected' && typeof d.rejectReason === 'string' && d.rejectReason.startsWith(CANCEL_PREFIX);
