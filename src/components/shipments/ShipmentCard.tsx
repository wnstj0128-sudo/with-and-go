import type { Shipment } from '../../api/types';
import { StorageTag } from '../common/Badge';
import { fmtDateTime, fmtNum } from '../common/format';
import { PhoneLink } from '../common/PhoneLink';
import { ShipmentTimeline } from '../common/ShipmentTimeline';
import { card } from '../common/ui';

export function ShipmentCard({ shipment: s }: { shipment: Shipment }) {
  return (
    <article className={`${card} shipment-card`}>
      <header className="shipment-card__head">
        <div className="shipment-card__heading">
          <h2>{s.itemName}</h2>
          <StorageTag type={s.storageType} />
        </div>
        <p className="shipment-card__quantity"><strong>{fmtNum(s.quantity)}<span>개</span></strong><span>{fmtNum(s.boxes)}박스</span></p>
      </header>
      <ShipmentTimeline shipment={s} showRoute />
      <footer className="shipment-card__footer">
        <div className="shipment-card__driver">
          <div>
            <span className="shipment-card__caption">담당 기사</span>
            <span className="shipment-card__driver-name">{s.driverName ?? '기사 미배정'}</span>
            <span className="shipment-card__plate">{s.plate}</span>
          </div>
          <PhoneLink phone={s.driverPhone} />
        </div>
        <p className="shipment-card__schedule"><span>운송 예정</span><time dateTime={s.scheduledAt}>{fmtDateTime(s.scheduledAt)}</time></p>
      </footer>
    </article>
  );
}
