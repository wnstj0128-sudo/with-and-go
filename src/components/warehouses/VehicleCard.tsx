import { STORAGE_LABEL } from '../../api/types';
import type { Vehicle } from '../../api/types';
import { Icon } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';
import { card } from '../common/ui';

export function VehicleCard({ vehicle: v }: { vehicle: Vehicle }) {
  return (
    <article className={`${card} flex flex-col gap-3 p-4`}>
      <div className="flex items-center gap-2">
        <Icon name="truck" className="size-5 text-fx-text-muted" />
        <h3 className="font-semibold tabular-nums">{v.plate}</h3>
        <span className="text-sm text-fx-text-muted">{v.label}</span>
      </div>
      <p className="text-sm tabular-nums text-fx-text-muted">
        {v.supports.map((t) => STORAGE_LABEL[t]).join('·')} · 적재 한도 {v.capacityBoxes}박스
      </p>
      <div className="vehicle-contact border-t border-fx-border pt-3 text-sm">
        <p>
          <span className="text-xs text-fx-text-muted">운전 담당</span> <span className="font-semibold">{v.driverName ?? '미배정'}</span>
        </p>
        <PhoneLink phone={v.driverPhone} />
      </div>
    </article>
  );
}
