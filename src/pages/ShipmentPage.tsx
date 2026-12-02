import { useState } from 'react';
import { listShipments } from '../api/shipments';
import { SHIPMENT_FLOW, SHIPMENT_STATUS_LABEL } from '../api/types';
import type { ShipmentStatus } from '../api/types';
import { Chips } from '../components/common/Chips';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { useResource } from '../components/common/useResource';
import { ShipmentCard } from '../components/shipments/ShipmentCard';
import { useOnDataChanged } from '../components/common/donationSignal';

const OPTIONS: { value: 'all' | ShipmentStatus; label: string }[] = [
  { value: 'all', label: '전체' },
  ...SHIPMENT_FLOW.map((s) => ({ value: s, label: SHIPMENT_STATUS_LABEL[s] })),
];

export function ShipmentPage() {
  const [status, setStatus] = useState<'all' | ShipmentStatus>('all');
  const { data, error, loading, reload, refresh } = useResource(() => listShipments({ status: status === 'all' ? undefined : status }), [status]);
  useOnDataChanged(() => { if (!loading) void refresh(); });

  return (
    <>
      <PageHeader title="운송 추적" />
      <div className="mb-4">
        <Chips label="운송 상태" value={status} onChange={setStatus} options={OPTIONS} />
      </div>
      {error && <ErrorState message={`운송 정보를 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={3} />}
      {data && data.length === 0 && <EmptyState title="운송 건이 없어요" hint="기부 상세에서 운송 배정을 확정하면 여기에 나타나요." />}
      {data && data.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.map((s) => (
            <ShipmentCard key={s.id} shipment={s} />
          ))}
        </div>
      )}
    </>
  );
}
