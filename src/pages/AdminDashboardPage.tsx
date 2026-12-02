import { Link } from 'react-router-dom';
import { loadAllDonations, summarizeDonations } from '../api/donations';
import { listShipments } from '../api/shipments';
import { fetchReferences } from '../api/staffFlows';
import { STORAGE_LABEL } from '../api/types';
import { capacitySummary, listAdjustments, ownWarehouses, staleZones } from '../api/warehouses';
import { DonationRow } from '../components/donations/DonationRow';
import { fmtDateTime, fmtNum } from '../components/common/format';
import { Icon } from '../components/common/Icon';
import type { IconName } from '../components/common/Icon';
import { PageHeader } from '../components/common/PageHeader';
import { ErrorState, Skeleton } from '../components/common/states';
import { UsageBar } from '../components/common/UsageBar';
import { useOnDonationCreated } from '../components/common/donationSignal';
import { useResource } from '../components/common/useResource';
import { useVisiblePolling } from '../components/common/useVisiblePolling';

const TONE_LABEL = { error: '긴급', warning: '주의' };

interface Attn {
  id: string;
  to: string;
  tone: 'error' | 'warning';
  title: string;
  detail: string;
}

function Kpi({ label, value, to, icon, tone }: {
  label: string;
  value: number;
  to: string;
  icon: IconName;
  tone: 'sage' | 'blue' | 'plum' | 'amber';
}) {
  return (
    <Link to={to} className={`ops-kpi ops-tone-${tone}`} aria-label={`${label} ${fmtNum(value)}건 보기`}>
      <span className="ops-kpi-icon"><Icon name={icon} className="size-5" /></span>
      <span className="ops-kpi-copy">
        <span className="ops-kpi-label">{label}</span>
        <span className="ops-kpi-value">{fmtNum(value)}<span>건</span></span>
      </span>
      <Icon name="chevronRight" className="ops-kpi-arrow size-4" />
    </Link>
  );
}

export function AdminDashboardPage() {
  const { data, error, loading, reload, refresh } = useResource(async () => {
    const [all, refs, shipments, adjustments] = await Promise.all([loadAllDonations(), fetchReferences(), listShipments(), listAdjustments(1)]);
    const warehouses = ownWarehouses(refs);
    return {
      stats: summarizeDonations(all.items, all.total),
      capacity: capacitySummary(warehouses),
      ships: { active: shipments.filter((s) => s.status === 'picked_up' || s.status === 'in_transit').length },
      incoming: all.items.filter((d) => d.status === 'received'),
      stale: staleZones(warehouses),
      loss: adjustments.lossBoxes,
    };
  }, []);
  useOnDonationCreated(() => { if (!loading) void refresh(); });
  useVisiblePolling(refresh, !loading);

  const attention: Attn[] = data
    ? [
        ...data.stats.attention.map((a): Attn => ({ id: a.id, to: `/donations/${a.donationId}`, tone: a.tone, title: a.title, detail: a.detail })),
        ...data.stale.map(
          (z): Attn => ({
            id: `zone-${z.zoneId}`,
            to: '/warehouses',
            tone: 'warning',
            title: `${z.warehouseName} ${STORAGE_LABEL[z.storageType]} 수량 확인`,
            detail: `마지막 확인 ${fmtDateTime(z.updatedAt)}${z.updatedBy ? ` · ${z.updatedBy}` : ''}`,
          }),
        ),
      ]
    : [];
  const urgentCount = attention.filter((a) => a.tone === 'error').length;
  const cautionCount = attention.length - urgentCount;

  return (
    <>
      <PageHeader title="홈" />
      {error && <ErrorState message={`현황을 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={4} />}
      {data && (
        <div className="ops-dashboard">
          <section aria-label="업무 현황 요약" className="ops-ribbon">
            <Kpi label="접수 대기" value={data.stats.byStatus.received} to="/donations?g=received" icon="inbox" tone="sage" />
            <Kpi label="진행 중" value={data.stats.byStatus.accepted + data.stats.byStatus.in_progress} to="/donations?g=active" icon="tasks" tone="amber" />
            <Kpi label="장터 등록" value={data.stats.byStatus.market} to="/market" icon="store" tone="plum" />
            <Kpi label="운송 중" value={data.ships.active} to="/shipments" icon="truck" tone="blue" />
          </section>

          <div className="ops-workspace">
            <div className="ops-ledger">
              <section aria-labelledby="attn-title" className="ops-attention">
                <div className="ops-section-heading">
                  <h2 id="attn-title" className="ops-attention-title">확인 필요</h2>
                  {attention.length > 0 && (
                    <div className="ops-attention-counts" aria-label={`긴급 ${urgentCount}건, 주의 ${cautionCount}건`}>
                      {urgentCount > 0 && <span className="ops-count-error">긴급 {urgentCount}</span>}
                      {cautionCount > 0 && <span className="ops-count-warning">주의 {cautionCount}</span>}
                    </div>
                  )}
                </div>
                {attention.length === 0 ? (
                  <div className="ops-empty"><Icon name="check" className="size-5 text-fx-success" /><p>지금 확인할 항목이 없어요.</p></div>
                ) : (
                  <ul className="ops-attention-list">
                    {attention.map((a) => (
                      <li key={a.id}>
                        <Link to={a.to} className={`ops-attention-row ops-severity-${a.tone}`}>
                          <span className="ops-task-icon"><Icon name="alert" className="size-4" /></span>
                          <span className="ops-task-copy">
                            <span className="ops-task-title">{a.title}</span>
                            <span className="ops-task-detail"><span className="ops-severity-label">{TONE_LABEL[a.tone]}</span><span>{a.detail}</span></span>
                          </span>
                          <Icon name="chevronRight" className="size-4 text-fx-text-muted" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="in-title" className="ops-incoming">
                <div className="ops-section-heading">
                  <h2 id="in-title">배정할 접수 <span className="ops-inline-count">{fmtNum(data.incoming.length)}</span></h2>
                  <Link to="/donations" className="ops-text-link">전체 보기<Icon name="chevronRight" className="size-4" /></Link>
                </div>
                {data.incoming.length === 0 ? (
                  <div className="ops-empty"><Icon name="inbox" className="size-5 text-fx-text-muted" /><p>배정할 접수가 없어요.</p></div>
                ) : (
                  <div className="ops-incoming-list">
                    {data.incoming.slice(0, 4).map((d) => <DonationRow key={d.id} donation={d} compact />)}
                  </div>
                )}
              </section>
            </div>

            <section aria-labelledby="cap-title" className="ops-capacity">
              <div className="ops-section-heading">
                <h2 id="cap-title">창고 보관 여력</h2>
                <Icon name="warehouse" className="size-5 text-fx-text-muted" />
              </div>
              <ul className="ops-capacity-list">
                {data.capacity.map((c) => (
                  <li key={c.storageType} className={`ops-capacity-zone ops-storage-${c.storageType}`}>
                    <div className="ops-zone-heading">
                      <span className="ops-zone-name"><span className="ops-zone-dot" />{STORAGE_LABEL[c.storageType]}</span>
                      <span className="ops-free"><span>빈자리</span><strong>{fmtNum(c.free)}</strong><span>박스</span></span>
                    </div>
                    <UsageBar storageType={c.storageType} capacity={c.capacity} used={c.used} reserved={c.reserved} />
                    <div className="ops-capacity-caption">
                      <span>적재 {fmtNum(c.used)} · 예약 {fmtNum(c.reserved)}</span>
                      <span>전체 {fmtNum(c.capacity)}박스</span>
                    </div>
                  </li>
                ))}
              </ul>
              <Link to="/warehouses" className="ops-capacity-link">창고 상세<Icon name="chevronRight" className="size-4" /></Link>
            </section>
          </div>

          <section aria-labelledby="flow-title" className="ops-box-ledger">
            <div className="ops-section-heading">
              <h2 id="flow-title">물량 집계</h2>
              <span className="ops-unit">박스 기준</span>
            </div>
            <dl className="ops-box-values">
              {[
                { label: '접수', value: data.stats.flow.receivedBoxes },
                { label: '배정', value: data.stats.flow.assignedBoxes },
                { label: '실제 처리', value: data.stats.flow.doneBoxes },
                { label: '폐기·손실', value: data.loss },
              ].map((r) => (
                <div key={r.label} className="ops-box-value">
                  <dt>{r.label}</dt>
                  <dd>{r.value === null ? '—' : <>{fmtNum(r.value)}<span>박스</span></>}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      )}
    </>
  );
}
