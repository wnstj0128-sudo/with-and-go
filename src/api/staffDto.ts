import { contractError, isObj } from './flows';
import { DONATION_STATUS_LABEL, ORG_TYPE_LABEL, SHIPMENT_FLOW, STORAGE_TYPES } from './types';
import type {
  Adjustment,
  AdjustmentPage,
  AiSummary,
  Allocation,
  Distribution,
  Donation,
  DonationPage,
  DonationStatus,
  InventoryLot,
  MarketListing,
  OrgType,
  Organization,
  Partner,
  Product,
  Program,
  Review,
  ReviewStatus,
  Shipment,
  ShipmentEvent,
  ShipmentStatus,
  Staff,
  StaffRole,
  StorageType,
  Vehicle,
  Warehouse,
  Zone,
} from './types';

// /staff-query·/staff-command 응답의 data를 앱 타입으로 읽는 엄격한 파서.
// 모든 필드는 필수이고, 명시된 nullable만 null을 받는다. 누락·형식 오류는 []/null로 숨기지 않고 계약 오류로 던진다.

export type P<T> = (v: unknown, path: string) => T;
type Shape<T> = { [K in keyof T]-?: P<T[K]> };

export interface References {
  currentUser: Staff;
  currentOrg: Organization;
  organizations: Organization[];
  products: Product[];
  programs: Program[];
  partners: Partner[];
  warehouses: Warehouse[];
  staff: Staff[];
  vehicles: Vehicle[];
}

const show = (v: unknown): string => {
  if (v === undefined) return '누락';
  if (v === null) return 'null';
  const s = JSON.stringify(v);
  return s === undefined ? String(v) : s.length > 40 ? `${s.slice(0, 40)}…` : s;
};
const bad = (path: string, why: string) => contractError(`${path}: ${why}`);

const str: P<string> = (v, p) => {
  if (typeof v !== 'string') throw bad(p, `문자열이 아니에요 (${show(v)})`);
  return v;
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID_RE.test(v);
const uuid: P<string> = (v, p) => {
  if (!isUuid(v)) throw bad(p, `UUID가 아니에요 (${show(v)})`);
  return v;
};
const toInteger = (v: unknown, p: string): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+$/.test(v) ? Number(v) : NaN;
  if (!Number.isSafeInteger(n)) throw bad(p, `정수가 아니에요 (${show(v)})`);
  return n;
};
const nonNegInt: P<number> = (v, p) => {
  const n = toInteger(v, p);
  if (n < 0) throw bad(p, `0 이상이어야 해요 (${n})`);
  return n;
};
const posInt: P<number> = (v, p) => {
  const n = toInteger(v, p);
  if (n < 1) throw bad(p, `1 이상이어야 해요 (${n})`);
  return n;
};
const bool: P<boolean> = (v, p) => {
  if (typeof v !== 'boolean') throw bad(p, `true/false가 아니에요 (${show(v)})`);
  return v;
};
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const iso: P<string> = (v, p) => {
  const s = str(v, p);
  if (!ISO_RE.test(s) || Number.isNaN(Date.parse(s))) throw bad(p, `ISO 날짜·시각이 아니에요 (${show(v)})`);
  return s;
};
const dateOnly: P<string> = (v, p) => {
  const s = str(v, p);
  const t = new Date(`${s}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== s) {
    throw bad(p, `날짜(YYYY-MM-DD)가 아니에요 (${show(v)})`);
  }
  return s;
};
const isNull: P<null> = (v, p) => {
  if (v !== null) throw bad(p, `null이어야 해요 (${show(v)})`);
  return null;
};
const literal =
  <T extends string>(x: T): P<T> =>
  (v, p) => {
    if (v !== x) throw bad(p, `${x}이어야 해요 (${show(v)})`);
    return x;
  };
const oneOf =
  <T extends string>(list: readonly T[]): P<T> =>
  (v, p) => {
    if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T;
    throw bad(p, `허용되지 않는 값이에요 (${show(v)})`);
  };
const nullable =
  <T>(f: P<T>): P<T | null> =>
  (v, p) =>
    v === null ? null : f(v, p);
const arr =
  <T>(f: P<T>): P<T[]> =>
  (v, p) => {
    if (!Array.isArray(v)) throw bad(p, `배열이 아니에요 (${show(v)})`);
    return v.map((x, i) => f(x, `${p}[${i}]`));
  };
const obj =
  <T extends object>(shape: Shape<T>): P<T> =>
  (v, p) => {
    if (!isObj(v)) throw bad(p, `객체가 아니에요 (${show(v)})`);
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) out[key] = (shape as Record<string, P<unknown>>)[key](v[key], `${p}.${key}`);
    return out as T;
  };

const storageType = oneOf<StorageType>(STORAGE_TYPES);
const orgType = oneOf<OrgType>(Object.keys(ORG_TYPE_LABEL) as OrgType[]);
const donationStatus = oneOf<DonationStatus>(Object.keys(DONATION_STATUS_LABEL) as DonationStatus[]);
const shipmentStatus = oneOf<ShipmentStatus>(SHIPMENT_FLOW);
const staffRole = oneOf<StaffRole>(['admin', 'field_worker', 'driver', 'partner']);

export const organization = obj<Organization>({
  id: uuid,
  name: str,
  type: orgType,
  address: str,
  contactName: str,
  contactPhone: str,
  contactEmail: nullable(str),
});

const product = obj<Product>({ id: uuid, name: str, category: str, storageType, unit: str, perBox: posInt });
const program = obj<Program>({ id: uuid, orgId: uuid, orgName: str, name: str, group: str });
const partner = obj<Partner>({
  org: organization,
  groups: arr(str),
  weeklyBoxes: obj<Record<StorageType, number | null>>({
    ambient: nullable(nonNegInt),
    cold: nullable(nonNegInt),
    frozen: nullable(nonNegInt),
  }),
});
const staff = obj<Staff>({ id: uuid, orgId: uuid, name: str, phone: str, role: staffRole, active: bool });

export const zone = obj<Zone>({
  id: uuid,
  warehouseId: uuid,
  storageType,
  capacityBoxes: nonNegInt,
  usedBoxes: nonNegInt,
  reservedBoxes: nonNegInt,
  tempRange: str,
  updatedAt: iso,
  updatedBy: nullable(str),
});

const warehouse = obj<Warehouse>({
  id: uuid,
  orgId: uuid,
  name: str,
  orgName: str,
  address: str,
  managerName: str,
  managerRole: str,
  managerPhone: str,
  managerEmail: nullable(str),
  openHours: str,
  zones: arr(zone),
});

const vehicle = obj<Vehicle>({
  id: uuid,
  plate: str,
  label: str,
  supports: arr(storageType),
  capacityBoxes: nonNegInt,
  driverName: nullable(str),
  driverPhone: nullable(str),
  orgName: str,
});

const distribution = obj<Distribution>({
  id: uuid,
  allocationId: uuid,
  programId: uuid,
  orgName: str,
  programName: str,
  recipientGroup: str,
  recipients: posInt,
  quantity: posInt,
  by: nullable(str),
  at: iso,
});

const allocation = obj<Allocation>({
  id: uuid,
  kind: oneOf(['store', 'ship', 'market'] as const),
  zoneId: nullable(uuid),
  warehouseName: nullable(str),
  destination: nullable(str),
  destinationOrgId: nullable(uuid),
  vehicleId: nullable(uuid),
  quantity: posInt,
  boxes: nonNegInt,
  actualQuantity: nullable(nonNegInt),
  status: oneOf(['planned', 'done'] as const),
  assignee: nullable(str),
  assigneeUserId: nullable(uuid),
  doneAt: nullable(iso),
  note: nullable(str),
  remainingQuantity: nullable(nonNegInt),
});

type AiRaw = {
  state: 'pending' | 'ready' | 'failed' | 'waiting';
  text: string | null;
  source: 'sample' | 'flow';
  generatedAt: null;
  recommendation: NonNullable<AiSummary['recommendation']> | null;
};
const aiRaw = obj<AiRaw>({
  state: oneOf(['pending', 'ready', 'failed', 'waiting'] as const),
  text: nullable(str),
  source: oneOf(['sample', 'flow'] as const),
  generatedAt: isNull,
  recommendation: nullable(oneOf(['accept', 'hold', 'reject', 'market'] as const)),
});

// 샘플 출처는 화면에서 '검토 대기'로 보이게 하고 샘플 문장을 숨긴다. flow의 ready는 줄바꿈을 포함한 원문을 그대로 보존한다.
const aiSummary: P<AiSummary> = (v, p) => {
  const r = aiRaw(v, p);
  if (r.state === 'failed') return { state: 'failed', text: '', source: r.source, generatedAt: null };
  if (r.source === 'sample' || r.state === 'waiting') return { state: 'waiting', text: '', source: r.source, generatedAt: null };
  if (r.state === 'pending') return { state: 'pending', text: '', source: r.source, generatedAt: null };
  if (!r.text || !r.text.trim()) throw bad(p, 'state가 ready인데 text가 비어 있어요');
  return { state: 'ready', text: r.text, source: r.source, generatedAt: null, recommendation: r.recommendation ?? undefined };
};

const review = obj<Review>({
  status: literal<ReviewStatus>('unchecked'),
  by: isNull,
  at: isNull,
  reason: isNull,
});

// 개인이 직접 접수한 건은 기부 업체 대신 기부자(donorPersonId)와 받는 기관(receivingOrgId)을 가진다.
// 전환 중인 응답에는 새 필드가 아직 없을 수 있어, 없으면 null(연락처 문자열은 빈 문자열)로 읽고 가짜 값을 만들지 않는다.
const maybe =
  <T>(f: P<T>): P<T | null> =>
  (v, p) =>
    v === undefined || v === null ? null : f(v, p);
const textOrEmpty: P<string> = (v, p) => (v === undefined || v === null ? '' : str(v, p));

const donationShape = obj<Donation>({
  id: uuid,
  code: str,
  donorOrgId: maybe(uuid),
  donorPersonId: maybe(uuid),
  receivingOrgId: maybe(uuid),
  receivingOrgName: maybe(str),
  donorName: str,
  donorContact: textOrEmpty,
  donorPhone: textOrEmpty,
  donorEmail: maybe(str),
  itemName: str,
  category: str,
  storageType,
  quantity: posInt,
  unit: str,
  perBox: posInt,
  boxes: posInt,
  expiryDate: dateOnly,
  pickupAddress: str,
  pickupFrom: iso,
  pickupTo: iso,
  memo: nullable(str),
  status: donationStatus,
  rejectReason: nullable(str),
  review,
  aiSummary,
  allocations: arr(allocation),
  distributions: arr(distribution),
  createdAt: iso,
  updatedAt: iso,
  unallocatedQuantity: nonNegInt,
});

export const donation: P<Donation> = (v, p) => {
  const d = donationShape(v, p);
  if (!d.donorOrgId && !d.donorPersonId) {
    throw bad(p, '기부 업체(donorOrgId)와 기부자(donorPersonId)가 모두 비어 있어요');
  }
  if (d.boxes !== Math.ceil(d.quantity / d.perBox)) {
    throw bad(p, `boxes(${d.boxes})가 ceil(quantity/perBox)=${Math.ceil(d.quantity / d.perBox)}와 달라요`);
  }
  return d;
};

export const donationPage = obj<DonationPage>({ items: arr(donation), total: nonNegInt, limit: posInt, offset: nonNegInt });

const shipmentEvent = obj<ShipmentEvent>({ status: shipmentStatus, note: nullable(str), at: iso, by: nullable(str) });

export const shipment = obj<Shipment>({
  id: uuid,
  donationId: uuid,
  allocationId: uuid,
  code: str,
  itemName: str,
  storageType,
  boxes: nonNegInt,
  quantity: posInt,
  fromAddress: str,
  toName: str,
  vehicleId: uuid,
  plate: str,
  driverName: nullable(str),
  driverPhone: nullable(str),
  status: shipmentStatus,
  scheduledAt: iso,
  events: arr(shipmentEvent),
});
export const shipmentList = arr(shipment);

export const marketListing = obj<MarketListing>({
  id: uuid,
  postedByOrgId: uuid,
  donationId: uuid,
  allocationId: nullable(uuid),
  code: str,
  itemName: str,
  storageType,
  quantity: posInt,
  unit: str,
  boxes: nonNegInt,
  expiryDate: dateOnly,
  pickupAddress: str,
  reason: str,
  status: oneOf(['open', 'claimed', 'withdrawn'] as const),
  postedAt: iso,
  claimedOrgId: nullable(uuid),
  claimedCompany: nullable(str),
  claimedContact: nullable(str),
  claimedPhone: nullable(str),
  claimedAt: nullable(iso),
});
export const listingList = arr(marketListing);

const adjustment = obj<Adjustment>({
  id: uuid,
  zoneId: uuid,
  warehouseName: str,
  storageType,
  kind: oneOf(['audit', 'loss'] as const),
  before: nonNegInt,
  after: nonNegInt,
  reason: str,
  by: nullable(str),
  at: iso,
});
export const adjustmentPage = obj<AdjustmentPage>({ items: arr(adjustment), lossBoxes: nonNegInt });

const inventoryLot = obj<InventoryLot>({
  id: uuid,
  zoneId: uuid,
  warehouseId: uuid,
  warehouseName: str,
  donationId: uuid,
  allocationId: uuid,
  code: str,
  itemName: str,
  storageType,
  quantity: nonNegInt,
  unit: str,
  perBox: posInt,
  boxes: nonNegInt,
  expiryDate: dateOnly,
  createdAt: iso,
});
export const lotList = arr(inventoryLot);

export const references = obj<References>({
  currentUser: staff,
  currentOrg: organization,
  organizations: arr(organization),
  products: arr(product),
  programs: arr(program),
  partners: arr(partner),
  warehouses: arr(warehouse),
  staff: arr(staff),
  vehicles: arr(vehicle),
});

// 개인 기부 API(donor.ts)가 같은 방식으로 응답을 읽을 수 있게 공유하는 기본 파서.
export { arr, dateOnly, donationStatus, iso, maybe, nonNegInt, obj, oneOf, posInt, product, shipmentStatus, storageType, str, uuid };
