import { Link } from 'react-router-dom';
import type { Donation } from '../../api/types';
import { ExpiryTag, StatusBadge, StorageTag } from '../common/Badge';
import { fmtMonthDay, fmtNum } from '../common/format';
import { Icon } from '../common/Icon';

export function DonationRow({ donation: d, compact = false }: { donation: Donation; compact?: boolean }) {
  return (
    <Link to={`/donations/${d.id}`} className={`donation-row ${compact ? 'is-compact' : ''}`}>
      <span className="record-title"><strong>{d.itemName}</strong><span>{d.donorName} · {fmtMonthDay(d.createdAt)} 접수</span></span>
      <span className="record-tags">{!compact && <StatusBadge status={d.status} />}<StorageTag type={d.storageType} /><ExpiryTag date={d.expiryDate} /></span>
      <span className="record-quantity"><strong>{fmtNum(d.boxes)}<small>박스</small></strong><span>{fmtNum(d.quantity)}{d.unit}</span></span>
      <Icon name="chevronRight" className="record-chevron size-4" />
    </Link>
  );
}
