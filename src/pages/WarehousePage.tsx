import { useState } from 'react';
import { partnersFor } from '../api/partners';
import { fetchReferences } from '../api/staffFlows';
import { STAFF_ROLE_LABEL, STORAGE_LABEL, STORAGE_TYPES } from '../api/types';
import type { StorageType } from '../api/types';
import { capacitySummary, ownWarehouses } from '../api/warehouses';
import { Chips } from '../components/common/Chips';
import { fmtNum } from '../components/common/format';
import { PageHeader } from '../components/common/PageHeader';
import { PhoneLink } from '../components/common/PhoneLink';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { UsageBar } from '../components/common/UsageBar';
import { card, sectionTitle } from '../components/common/ui';
import { useResource } from '../components/common/useResource';
import { PartnerCard } from '../components/partners/PartnerCard';
import { VehicleCard } from '../components/warehouses/VehicleCard';
import { WarehouseCard } from '../components/warehouses/WarehouseCard';
import { useOnDataChanged } from '../components/common/donationSignal';

const OPTIONS: { value: 'all' | StorageType; label: string }[] = [
  { value: 'all', label: '모든 창고' },
  ...STORAGE_TYPES.map((t) => ({ value: t, label: `${STORAGE_LABEL[t]} 가능` })),
];

export function WarehousePage() {
  const [type, setType] = useState<'all' | StorageType>('all');
  const refs = useResource(() => fetchReferences(), []);
  useOnDataChanged(() => { if (!refs.loading) void refs.refresh(); });

  const own = refs.data ? ownWarehouses(refs.data) : null;
  const summary = own ? capacitySummary(own) : null;
  const warehouses = own ? (type === 'all' ? own : own.filter((w) => w.zones.some((z) => z.storageType === type))) : null;
  const partners = refs.data ? partnersFor(refs.data, type === 'all' ? undefined : type) : null;
  const vehicles = refs.data?.vehicles ?? null;
  const staff = refs.data ? refs.data.staff.filter((s) => s.active) : null;

  return (
    <>
      <PageHeader title="창고·인프라" />

      {refs.error && <ErrorState message={`창고 정보를 불러오지 못했어요. ${refs.error}`} onRetry={refs.reload} />}
      {refs.loading && !refs.data && <Skeleton rows={3} />}

      {summary && (
        <section aria-label="보관 유형별 합계" className="mb-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          {summary.map((c) => (
            <div key={c.storageType} className={`${card} flex flex-col gap-2 p-4`}>
              <div className="flex items-baseline justify-between">
                <span className="font-medium">{STORAGE_LABEL[c.storageType]} 전체</span>
                <span className="text-sm tabular-nums text-fx-text-muted">
                  여력 <span className="text-lg font-semibold text-fx-text">{fmtNum(c.free)}</span>박스
                </span>
              </div>
              <UsageBar storageType={c.storageType} capacity={c.capacity} used={c.used} reserved={c.reserved} />
            </div>
          ))}
        </section>
      )}

      {refs.data && (
        <div className="mb-3">
          <Chips label="보관 유형" value={type} onChange={setType} options={OPTIONS} />
        </div>
      )}

      {warehouses && warehouses.length === 0 && <EmptyState title="해당 보관 유형을 지원하는 창고가 없어요" hint="다른 보관 유형을 선택해 보세요." />}
      {warehouses && warehouses.length > 0 && (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((w) => (
            <WarehouseCard key={w.id} warehouse={w} />
          ))}
        </div>
      )}

      {partners && (
        <section className="mt-8" aria-labelledby="partner-title">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="partner-title" className={sectionTitle}>
              전달 가능 기관
            </h2>
            <p className="text-xs text-fx-text-muted">주간 수용 지침 · 확정 수령량이나 남은 수량이 아니에요</p>
          </div>
          {partners.length === 0 && <EmptyState title="이번 주 받을 수 있는 기관이 없어요" hint="다른 보관 유형을 선택해 보세요." />}
          {partners.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {partners.map((p) => (
                <PartnerCard key={p.org.id} partner={p} />
              ))}
            </div>
          )}
        </section>
      )}

      {vehicles && (
        <section className="mt-8" aria-labelledby="veh-title">
          <h2 id="veh-title" className={`${sectionTitle} mb-3`}>
            차량·운전 담당자
          </h2>
          {vehicles.length === 0 && <EmptyState title="등록된 차량이 없어요" />}
          {vehicles.length > 0 && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          )}
        </section>
      )}

      {staff && staff.length > 0 && (
        <section className="mt-8" aria-labelledby="staff-title">
          <h2 id="staff-title" className={`${sectionTitle} mb-3`}>
            현장 실무자
          </h2>
          <ul className={`${card} divide-y divide-fx-border`}>
            {staff.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                <span>
                  <span className="font-medium">{s.name}</span> <span className="text-sm text-fx-text-muted">{STAFF_ROLE_LABEL[s.role]}</span>
                </span>
                <PhoneLink phone={s.phone} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
