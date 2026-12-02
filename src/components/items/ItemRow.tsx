import { Link } from 'react-router-dom';
import { DONATION_STATUS_LABEL } from '../../api/types';
import type { Donation, DonationStatus } from '../../api/types';
import { StorageTag } from '../common/Badge';
import { fmtDate, fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { dayLabel, tierOf } from './expiry';

function stageOf(d: Donation): string {
  if (d.status === 'received') return '접수 · 배정 전';
  if (d.status === 'market') return '장터 등록';
  const places = d.allocations.flatMap((al) => {
    if (al.kind === 'store' && al.warehouseName) return [al.warehouseName];
    if (al.kind === 'ship' && al.destination) return [al.destination];
    return [];
  });
  return [DONATION_STATUS_LABEL[d.status], ...new Set(places)].join(' · ');
}

const NO_UNALLOCATED_NOTE: DonationStatus[] = ['received', 'rejected', 'market', 'claimed'];

// stock: 이 접수의 현재 창고 재고(품목 수량) 합계. null이면 재고 기록을 확인하지 못한 것이다.
export function ItemRow({ donation: d, stock = null }: { donation: Donation; stock?: number | null }) {
  const tier = tierOf(d.expiryDate);
  const stored = d.allocations.some((al) => al.kind === 'store' && al.status === 'done');
  const showUnallocated = d.unallocatedQuantity > 0 && !NO_UNALLOCATED_NOTE.includes(d.status);
  return (
    <Link to={`/donations/${d.id}`} className={`item-row urgency-${tier}`}>
      <span className="item-main"><strong>{d.itemName}</strong><span className="item-location"><StorageTag type={d.storageType} /><span>{stageOf(d)}</span></span></span>
      <span className="record-quantity">
        <strong>{fmtNum(d.boxes)}<small>박스</small></strong>
        <span>접수 {fmtNum(d.quantity)}{d.unit}</span>
        {stored && <span className="block text-xs">{stock !== null ? `재고 ${fmtNum(stock)}${d.unit}` : '재고 미확인'}</span>}
        {showUnallocated && <span className="block text-xs">미배정 {fmtNum(d.unallocatedQuantity)}{d.unit}</span>}
      </span>
      <span className="item-expiry"><Icon name="clock" className="size-4" /><strong className="item-dday">{dayLabel(d.expiryDate)}</strong><span>{fmtDate(d.expiryDate)}</span></span>
      <Icon name="chevronRight" className="record-chevron size-4" />
    </Link>
  );
}
