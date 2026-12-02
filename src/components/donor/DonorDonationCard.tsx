import type { ReactNode } from 'react';
import { CANCEL_DEFAULT, CANCEL_PREFIX, isDonorCancelled, SHIPMENT_STATUS_LABEL } from '../../api/types';
import type { PersonalAllocation, PersonalDonation, PersonalShipment } from '../../api/donor';
import { ExpiryTag, Pill, StatusBadge, StorageTag } from '../common/Badge';
import { fmtDateTime, fmtMonthDay, fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { btnDanger, card } from '../common/ui';

// 기부자는 창고에 도착한 것으로 끝났다고 보지 않는다. 마지막 단계는 받는 분께 실제로 전달되는 것이다.
const STEPS = ['접수', '배정', '입고·인계', '전달'];

function stepOf(d: PersonalDonation): number {
  if (d.status === 'rejected') return -1;
  if (d.distributions.length > 0) return 3;
  if (d.status === 'received') return 0;
  if (d.status === 'accepted' || d.status === 'market') return 1;
  return 2;
}

function describe(d: PersonalDonation, arrived: number, given: number, allGiven: boolean): ReactNode {
  if (given > 0) {
    return allGiven ? (
      <>
        도착한 {fmtNum(arrived)}
        {d.unit}을 모두 전달했어요.
      </>
    ) : (
      <>
        도착한 {fmtNum(arrived)}
        {d.unit} 중 {fmtNum(given)}
        {d.unit}을 전달했어요.
      </>
    );
  }
  if (isDonorCancelled(d)) return '접수를 취소했어요. 더 이상 진행되지 않아요.';
  switch (d.status) {
    case 'received':
      return '접수됐어요. 기관이 내용을 확인한 뒤 받을 수 있는지 안내해요. 접수만으로 기부가 확정되지는 않아요.';
    case 'accepted':
      return '받을 창고와 운송이 정해졌어요.';
    case 'market':
      return '직접 받기 어려워 다른 업체가 가져갈 수 있도록 장터에 올렸어요.';
    case 'in_progress':
      return '현장에서 입고·운송을 진행하고 있어요.';
    case 'stored':
    case 'completed':
      return '창고와 기관에 도착했어요. 곧 필요한 분들께 전달돼요.';
    case 'claimed':
      return '다른 협력 업체가 가져갔어요. 이후 전달은 그 업체에서 이어가요.';
    default:
      return '이번에는 받기 어려워요.';
  }
}

function routeText(a: PersonalAllocation, unit: string): string {
  const qty = `${fmtNum(a.quantity)}${unit}`;
  if (a.kind === 'store') return `창고 보관 · ${qty}`;
  if (a.kind === 'ship') return `${a.destination ?? '협력 기관'} 운송 · ${qty}`;
  return `장터 · ${qty}`;
}

function routeState(a: PersonalAllocation, shipment: PersonalShipment | undefined): string {
  if (a.kind === 'market') return a.status === 'done' ? '양도 완료' : '가져갈 업체를 찾는 중';
  if (a.status === 'done') return '완료';
  return shipment ? SHIPMENT_STATUS_LABEL[shipment.status] : '예정';
}

export function DonorDonationCard({ donation: d, onCancel }: { donation: PersonalDonation; onCancel?: (d: PersonalDonation) => void }) {
  const cancelled = isDonorCancelled(d);
  const canCancel = Boolean(onCancel) && d.status === 'received' && d.allocations.length === 0 && d.shipments.length === 0 && d.distributions.length === 0;
  const cancelReason = cancelled ? (d.rejectReason ?? '').slice(CANCEL_PREFIX.length).trim() : '';
  const step = stepOf(d);
  const arrived = d.allocations.filter((a) => a.kind !== 'market' && a.status === 'done').reduce((s, a) => s + (a.actualQuantity ?? 0), 0);
  const given = d.distributions.reduce((s, g) => s + g.quantity, 0);
  const allGiven = given > 0 && given >= arrived && (d.status === 'stored' || d.status === 'completed');
  const hasDetail = d.allocations.length > 0 || d.distributions.length > 0;

  return (
    <article className={`${card} flex flex-col gap-3 p-4`}>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 truncate font-semibold">{d.itemName}</h2>
          <p className="shrink-0 text-sm tabular-nums">
            {fmtNum(d.quantity)}
            {d.unit}
          </p>
        </div>
        <p className="mt-0.5 truncate text-sm text-fx-text-muted">{d.receivingOrgName}에 기부</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-fx-text-muted">
          <span>{fmtMonthDay(d.createdAt)} 접수</span>
          <StorageTag type={d.storageType} />
          {step < 0 && (cancelled ? <Pill tone="muted">취소됨</Pill> : <StatusBadge status={d.status} />)}
          {d.status !== 'completed' && d.status !== 'claimed' && d.status !== 'rejected' && !allGiven && <ExpiryTag date={d.expiryDate} />}
        </div>
      </div>
      {step >= 0 && (
        <ol className="grid grid-cols-4 gap-1" aria-label="진행 단계">
          {STEPS.map((s, i) => (
            <li key={s} aria-current={i === step && !allGiven ? 'step' : undefined} className="flex flex-col gap-1">
              <span className={`h-1.5 rounded-full ${i <= step ? 'bg-fx-primary' : 'bg-fx-border'}`} />
              <span className={`text-xs ${i <= step ? 'text-fx-text' : 'text-fx-text-muted'}`}>{s}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-sm">{describe(d, arrived, given, allGiven)}</p>
      {cancelled && cancelReason && cancelReason !== CANCEL_DEFAULT && <p className="text-sm text-fx-text-muted">사유: {cancelReason}</p>}
      {d.status === 'rejected' && !cancelled && d.rejectReason && <p className="text-sm text-fx-error">사유: {d.rejectReason}</p>}
      <p className="text-xs tabular-nums text-fx-text-muted">접수번호 {d.code}</p>

      {step >= 1 && hasDetail && (
        <details open={d.distributions.length > 0} className="group border-t border-fx-border pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-fx-primary">
            전달 경로와 전달받은 곳
            <Icon name="chevronRight" className="size-4 text-fx-text-muted transition-transform group-open:rotate-90" />
          </summary>
          <div className="mt-1 flex flex-col gap-4">
            {d.allocations.length > 0 && (
              <section aria-label="전달 경로">
                <h3 className="mb-1 text-xs font-medium text-fx-text-muted">전달 경로</h3>
                <ul className="flex flex-col gap-1 text-sm">
                  {d.allocations.map((a) => (
                    <li key={a.id} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0">{routeText(a, d.unit)}</span>
                      <span className="shrink-0 text-xs text-fx-text-muted">
                        {routeState(a, d.shipments.find((s) => s.allocationId === a.id))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section aria-label="전달받은 곳">
              <h3 className="mb-1 text-xs font-medium text-fx-text-muted">전달받은 곳</h3>
              {d.distributions.length === 0 ? (
                <p className="text-sm text-fx-text-muted">아직 전달 기록이 없어요. 기관이 전달하면 여기에 표시돼요.</p>
              ) : (
                <ul className="divide-y divide-fx-border">
                  {d.distributions.map((g) => (
                    <li key={g.id} className="flex items-start justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{g.orgName}</p>
                        <p className="text-xs text-fx-text-muted">{fmtDateTime(g.at)}</p>
                      </div>
                      <p className="shrink-0 text-sm font-semibold tabular-nums">
                        {fmtNum(g.quantity)}
                        {d.unit}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </details>
      )}
      {canCancel && <div className="border-t border-fx-border pt-3"><button type="button" className={btnDanger} onClick={() => onCancel?.(d)}>접수 취소</button></div>}
    </article>
  );
}
