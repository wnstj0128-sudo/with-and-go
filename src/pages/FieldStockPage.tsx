import { useState } from 'react';
import { fetchReferences } from '../api/staffFlows';
import { ADJUST_LABEL, STORAGE_LABEL } from '../api/types';
import { adjustAudit, adjustLoss, listAdjustments, listInventory, ownWarehouses } from '../api/warehouses';
import { Chips } from '../components/common/Chips';
import { Pill } from '../components/common/Badge';
import { fmtDateTime } from '../components/common/format';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { card, sectionTitle } from '../components/common/ui';
import { useResource } from '../components/common/useResource';
import { ZoneAdjustCard } from '../components/field/ZoneAdjustCard';
import { useOnDataChanged } from '../components/common/donationSignal';

export function FieldStockPage() {
  const { data, error, loading, reload, refresh } = useResource(async () => {
    const [refs, lots, history] = await Promise.all([fetchReferences(), listInventory(), listAdjustments(5)]);
    return { refs, warehouses: ownWarehouses(refs), lots, history: history.items };
  }, []);
  useOnDataChanged(() => { if (!loading) void refresh(); });
  const [warehouseId, setWarehouseId] = useState('');
  const [notice, setNotice] = useState('');

  const current = data ? (data.warehouses.find((w) => w.id === warehouseId) ?? data.warehouses[0]) : undefined;

  return (
    <>
      <PageHeader title="수량 업데이트" subtitle="창고에서 확인한 실제 적재량을 기록해요." />
      {error && <ErrorState message={`창고 정보를 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={3} />}
      {data && data.warehouses.length === 0 && <EmptyState title="관리하는 창고가 없어요" hint="우리 기관에 등록된 창고가 있어야 수량을 기록할 수 있어요." />}
      {data && current && (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-fx-text-muted">기록자 {data.refs.currentUser.name}</p>
          <Chips
            label="창고"
            value={current.id}
            onChange={setWarehouseId}
            options={data.warehouses.map((w) => ({ value: w.id, label: w.name }))}
          />
          <p aria-live="polite" className="min-h-5 text-sm text-fx-success">
            {notice}
          </p>
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {current.zones.map((z) => (
              <ZoneAdjustCard
                key={`${z.id}-${z.usedBoxes}-${z.reservedBoxes}-${z.updatedAt}`}
                zone={z}
                lots={data.lots.filter((l) => l.zoneId === z.id)}
                onAudit={async (n, reason) => {
                  await adjustAudit(z.id, n, reason);
                  setNotice(`${current.name} ${STORAGE_LABEL[z.storageType]} ${ADJUST_LABEL.audit}를 ${n}박스로 저장했어요.`);
                  reload();
                }}
                onLoss={async (items, reason) => {
                  await adjustLoss(z.id, items, reason);
                  setNotice(`${current.name} ${STORAGE_LABEL[z.storageType]} ${ADJUST_LABEL.loss}을 기록했어요.`);
                  reload();
                }}
              />
            ))}
          </div>

          <section className={`${card} p-4`} aria-label="최근 조정">
            <h2 className={`${sectionTitle} mb-2`}>최근 기록</h2>
            {data.history.length === 0 ? (
              <p className="text-sm text-fx-text-muted">아직 기록이 없어요.</p>
            ) : (
              <ul className="flex flex-col gap-3 text-sm">
                {data.history.map((h) => (
                  <li key={h.id} className="border-b border-fx-border pb-3 last:border-0 last:pb-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <Pill tone={h.kind === 'loss' ? 'error' : 'info'}>{ADJUST_LABEL[h.kind]}</Pill>
                      {h.warehouseName} {STORAGE_LABEL[h.storageType]} ·{' '}
                      <span className="tabular-nums">
                        {h.before} → {h.after}박스
                      </span>
                    </p>
                    <p className="mt-1 text-fx-text-muted">
                      {[h.reason, h.by, fmtDateTime(h.at)].filter(Boolean).join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
