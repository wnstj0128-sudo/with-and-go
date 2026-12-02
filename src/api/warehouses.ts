import { command, queryStaff } from './staffFlows';
import type { References } from './staffFlows';
import { adjustmentPage, lotList, zone as zoneParser } from './staffDto';
import type { Row } from './flows';
import { STORAGE_TYPES } from './types';
import type { AdjustmentPage, CapacitySummary, InventoryLot, PlacementSuggestion, StorageType, Warehouse, Zone } from './types';

export const freeBoxes = (z: Zone) => Math.max(0, z.capacityBoxes - z.usedBoxes - z.reservedBoxes);

// 현재 기관 소유 창고만 다룬다. 소속 확인은 서버도 한다.
export const ownWarehouses = (refs: References): Warehouse[] => refs.warehouses.filter((w) => w.orgId === refs.currentOrg.id);

export function capacitySummary(list: Warehouse[]): CapacitySummary[] {
  return STORAGE_TYPES.map((storageType) => {
    const zones = list.flatMap((w) => w.zones).filter((z) => z.storageType === storageType);
    const capacity = zones.reduce((s, z) => s + z.capacityBoxes, 0);
    const used = zones.reduce((s, z) => s + z.usedBoxes, 0);
    const reserved = zones.reduce((s, z) => s + z.reservedBoxes, 0);
    return { storageType, capacity, used, reserved, free: Math.max(0, capacity - used - reserved), warehouses: zones.length };
  });
}

export interface StaleZone {
  zoneId: string;
  warehouseName: string;
  storageType: StorageType;
  updatedAt: string;
  updatedBy: string | null;
}

// 오랫동안 수량 확인이 없는 구역. 확인되지 않은 수치로 배정하지 않도록 알린다.
export function staleZones(list: Warehouse[], hours = 24): StaleZone[] {
  const limit = Date.now() - hours * 3600e3;
  return list
    .flatMap((w) => w.zones.map((z) => ({ w, z })))
    .filter(({ z }) => new Date(z.updatedAt).getTime() < limit)
    .map(({ w, z }) => ({ zoneId: z.id, warehouseName: w.name, storageType: z.storageType, updatedAt: z.updatedAt, updatedBy: z.updatedBy }));
}

export async function listAdjustments(limit = 5): Promise<AdjustmentPage> {
  return queryStaff('adjustments', { limit }, adjustmentPage);
}

export async function listInventory(filter: { zoneId?: string; donationId?: string; includeEmpty?: boolean } = {}): Promise<InventoryLot[]> {
  const payload: Row = {};
  if (filter.zoneId) payload.zoneId = filter.zoneId;
  if (filter.donationId) payload.donationId = filter.donationId;
  if (filter.includeEmpty) payload.includeEmpty = true;
  return queryStaff('inventory', payload, lotList);
}

const ownZone = (refs: References, zoneId: string): Zone => {
  const z = ownWarehouses(refs)
    .flatMap((w) => w.zones)
    .find((x) => x.id === zoneId);
  if (!z) throw new Error('우리 기관의 보관 구역을 찾을 수 없어요.');
  return z;
};

/** 공간 실사: 구역의 적재 박스 수만 바꾼다. 품목별 재고 수량은 바뀌지 않는다. */
export async function adjustAudit(zoneId: string, newUsed: number, reason: string): Promise<Zone> {
  const why = reason.trim();
  if (!Number.isInteger(newUsed) || newUsed < 0) throw new Error('적재량은 0 이상의 정수여야 해요.');
  if (!why) throw new Error('변경 사유를 입력해 주세요.');
  return command('stock_adjust', { kind: 'audit', zoneId, newUsed, reason: why }, zoneParser, (refs) => {
    const z = ownZone(refs, zoneId);
    if (newUsed + z.reservedBoxes > z.capacityBoxes) {
      throw new Error(`예약 ${z.reservedBoxes}박스를 포함해 총용량 ${z.capacityBoxes}박스를 넘을 수 없어요.`);
    }
  });
}

/** 폐기·손실: 실제 재고 lot과 품목 수량을 골라 기록한다. 박스 수를 추정하거나 먼저 만료되는 순서로 자동 차감하지 않는다. */
export async function adjustLoss(zoneId: string, lossItems: { lotId: string; quantity: number }[], reason: string): Promise<Zone> {
  const why = reason.trim();
  if (!lossItems.length) throw new Error('폐기·손실한 품목을 하나 이상 골라 주세요.');
  if (new Set(lossItems.map((i) => i.lotId)).size !== lossItems.length) throw new Error('같은 재고를 두 번 고를 수 없어요.');
  if (lossItems.some((i) => !Number.isInteger(i.quantity) || i.quantity < 1)) throw new Error('폐기·손실 수량은 1 이상의 정수여야 해요.');
  if (!why) throw new Error('변경 사유를 입력해 주세요.');
  return command(
    'stock_adjust',
    { kind: 'loss', zoneId, lossItems: lossItems.map((i) => ({ lotId: i.lotId, quantity: i.quantity })), reason: why },
    zoneParser,
    (refs) => {
      ownZone(refs, zoneId);
    },
  );
}

// 창고를 늘리지 않고, 우리 기관의 같은 보관 유형 구역 여력을 큰 순서로 채워 배정을 추천한다.
export function recommendPlacement(
  list: Warehouse[],
  need: { storageType: StorageType; quantity: number; perBox: number },
): PlacementSuggestion {
  const zones = list
    .flatMap((w) => w.zones.filter((z) => z.storageType === need.storageType).map((z) => ({ w, z, free: freeBoxes(z) })))
    .filter((x) => x.free > 0)
    .sort((a, b) => b.free - a.free || a.z.id.localeCompare(b.z.id));
  let left = Math.ceil(need.quantity / need.perBox);
  let leftQty = need.quantity;
  const assignments: PlacementSuggestion['assignments'] = [];
  for (const { w, z, free } of zones) {
    if (left <= 0) break;
    const boxes = Math.min(left, free);
    const quantity = Math.min(leftQty, boxes * need.perBox);
    assignments.push({ warehouseName: w.name, zoneId: z.id, boxes, quantity });
    left -= boxes;
    leftQty -= quantity;
  }
  return { assignments, unplacedBoxes: left };
}
