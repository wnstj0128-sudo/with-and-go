import type { Donation, InventoryLot } from '../../api/types';

/** 보관 접수가 전부 배정·입고되고 모든 배정의 실제 잔량이 0으로 확인된 경우에만 true. 미확인(null)·미배정·미완료는 false. */
export function isGone(d: Donation): boolean {
  return (
    d.status === 'stored' &&
    d.unallocatedQuantity === 0 &&
    d.allocations.length > 0 &&
    d.allocations.every((a) => a.status === 'done' && a.remainingQuantity === 0)
  );
}

/**
 * 이 접수의 현재 창고 재고(품목 수량) 합계.
 * 완료된 보관 배정이 없거나, 배정 하나라도 잔량 미확인·재고 행 누락·재고 합과 잔량 불일치면 null(미확인)이다.
 * 모든 완료 보관 배정이 확인될 때만 합계(0 포함)를 돌려준다. 다른 접수·배정의 재고는 더하지 않는다.
 */
export function inventoryQuantityForDonation(d: Donation, lots: InventoryLot[]): number | null {
  const done = d.allocations.filter((a) => a.kind === 'store' && a.status === 'done');
  if (done.length === 0) return null;
  let sum = 0;
  for (const a of done) {
    if (a.remainingQuantity === null) return null;
    const rows = lots.filter((l) => l.donationId === d.id && l.allocationId === a.id);
    if (rows.length === 0) return null;
    const lotSum = rows.reduce((s, l) => s + l.quantity, 0);
    if (lotSum !== a.remainingQuantity) return null;
    sum += lotSum;
  }
  return sum;
}
