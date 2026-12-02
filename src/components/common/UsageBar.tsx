import type { StorageType } from '../../api/types';

const FILL: Record<StorageType, string> = { ambient: 'bg-fx-data-3', cold: 'bg-fx-info', frozen: 'bg-fx-data-5' };

export function UsageBar({
  storageType,
  capacity,
  used,
  reserved = 0,
}: {
  storageType: StorageType;
  capacity: number;
  used: number;
  reserved?: number;
}) {
  const pct = (n: number) => `${capacity > 0 ? Math.min(100, (n / capacity) * 100) : 0}%`;
  return (
    <div
      role="img"
      aria-label={`적재 ${used}박스, 예약 ${reserved}박스, 총용량 ${capacity}박스`}
      className="flex h-2.5 w-full overflow-hidden rounded-full bg-fx-border"
    >
      <div className={FILL[storageType]} style={{ width: pct(used) }} />
      <div className="bg-fx-text-muted" style={{ width: pct(reserved) }} />
    </div>
  );
}
