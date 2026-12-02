import { STORAGE_LABEL } from '../../api/types';
import type { Warehouse, Zone, StorageType } from '../../api/types';
import { freeBoxes } from '../../api/warehouses';
import { Pill } from '../common/Badge';
import { fmtDateTime, fmtNum, isStale } from '../common/format';
import { Icon } from '../common/Icon';
import type { IconName } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';
import { UsageBar } from '../common/UsageBar';
import { card } from '../common/ui';

const ZONE_ICON: Record<StorageType, IconName> = { ambient: 'boxes', cold: 'thermometer', frozen: 'snow' };

// 확인 시각과 확인자. 확인자가 기록되지 않았으면 시각만 보여준다.
const checkedText = (z: Zone) => `${fmtDateTime(z.updatedAt)}${z.updatedBy ? ` · ${z.updatedBy}` : ''}`;

export function WarehouseCard({ warehouse: w }: { warehouse: Warehouse }) {
  const latest = w.zones.reduce<Zone | null>(
    (a, z) => (!a || new Date(z.updatedAt).getTime() > new Date(a.updatedAt).getTime() ? z : a), null,
  );
  return (
    <article className={`${card} warehouse-card`}>
      <header>
        <h2 className="text-base font-semibold">{w.name}</h2>
        <p className="warehouse-address"><Icon name="pin" className="size-4 shrink-0" />{w.address}</p>
      </header>
      <ul className="warehouse-zones">
        {w.zones.map((z) => {
          const free = freeBoxes(z);
          return (
            <li key={z.id} className={`warehouse-zone storage-${z.storageType}`}>
              <div className="zone-heading">
                <span className="zone-kind"><span className="zone-icon"><Icon name={ZONE_ICON[z.storageType]} className="size-4" /></span><span><strong>{STORAGE_LABEL[z.storageType]}</strong><small>{z.tempRange}</small></span></span>
                <span className={`zone-free ${free === 0 ? 'text-fx-error' : ''}`}>빈자리 <strong>{fmtNum(free)}</strong><span>박스</span></span>
              </div>
              <UsageBar storageType={z.storageType} capacity={z.capacityBoxes} used={z.usedBoxes} reserved={z.reservedBoxes} />
              <div className="zone-caption"><span>적재 {fmtNum(z.usedBoxes)}{z.reservedBoxes > 0 && ` · 예약 ${fmtNum(z.reservedBoxes)}`}</span><span>총 {fmtNum(z.capacityBoxes)}박스</span></div>
              {isStale(z.updatedAt) && <p className="zone-stale"><Pill tone="warning">수량 확인 필요</Pill><span>{fmtDateTime(z.updatedAt)} 확인</span></p>}
            </li>
          );
        })}
      </ul>
      <footer className="warehouse-footer">
        <div className="warehouse-contact"><p><strong>{w.managerName}</strong><span>{w.managerRole}</span></p><PhoneLink phone={w.managerPhone} /></div>
        <details className="quiet-details">
          <summary>운영 정보<Icon name="chevronDown" className="size-4" /></summary>
          <dl className="icon-facts">
            {w.managerEmail && <div><dt><Icon name="mail" className="size-4" /><span className="sr-only">이메일</span></dt><dd><a href={`mailto:${w.managerEmail}`}>{w.managerEmail}</a></dd></div>}
            <div><dt><Icon name="clock" className="size-4" /><span className="sr-only">운영 시간</span></dt><dd>{w.openHours}</dd></div>
            {latest && <div><dt><Icon name="history" className="size-4" /><span className="sr-only">최근 수량 확인</span></dt><dd>{checkedText(latest)}</dd></div>}
          </dl>
          <dl className="zone-checks">{w.zones.map(z => <div key={z.id}><dt>{STORAGE_LABEL[z.storageType]} 확인</dt><dd>{checkedText(z)}</dd></div>)}</dl>
        </details>
      </footer>
    </article>
  );
}
