import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { confirmAllocation, getDonation, publishToMarket, rejectDonation, withdrawFromMarket } from '../api/donations';
import { assigneeStaff, shipDestinations } from '../api/organizations';
import { fetchReferences } from '../api/staffFlows';
import { ALLOCATION_LABEL } from '../api/types';
import type { Allocation, AllocationInput, Donation } from '../api/types';
import { ownWarehouses } from '../api/warehouses';
import { AiSummaryBox } from '../components/donations/AiSummaryBox';
import { AllocationPlanner } from '../components/donations/AllocationPlanner';
import { DonationFacts } from '../components/donations/DonationFacts';
import { useAiSummary } from '../components/donations/useAiSummary';
import { Pill } from '../components/common/Badge';
import { Dialog } from '../components/common/Dialog';
import { useOnDataChanged } from '../components/common/donationSignal';
import { fmtDateTime, fmtNum } from '../components/common/format';
import { BackButton, PageHeader } from '../components/common/PageHeader';
import { ErrorState, Skeleton } from '../components/common/states';
import { btnDanger, btnGhost, btnPrimary, card, Field, inputCls, sectionTitle } from '../components/common/ui';
import { useResource } from '../components/common/useResource';

// 창고 입고·기관 인계(배정의 완료)와 받는 분께 실제 전달(전달 내역)은 서로 다른 단계다.
const doneLabel = { store: '입고 완료', ship: '인계 완료', market: '완료' } as const;
const allocationMeta = (a: Allocation) => [a.assignee, a.doneAt && `${fmtDateTime(a.doneAt)} 완료`, a.note].filter(Boolean).join(' · ');

export function DonationDetailPage() {
  const { id = '' } = useParams();
  const donation = useResource(() => getDonation(id), [id]);
  const aux = useResource(() => fetchReferences(), []);
  useOnDataChanged(() => {
    if (!donation.loading) void donation.refresh();
    if (!aux.loading) void aux.refresh();
  });
  const [busy, setBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<'reject' | 'market' | null>(null);
  const [text, setText] = useState('');
  const [dialogError, setDialogError] = useState<string | null>(null);

  // 다른 접수로 옮기는 동안 이전 접수의 내용이 남아 보이지 않도록 현재 id와 같은 데이터만 쓴다.
  const d = donation.data?.id === id ? donation.data : null;
  const ai = useAiSummary(id, d?.aiSummary ?? null);
  // 개인 접수는 자동 AI 실행이 아직 연결되지 않아 queued를 실행 중으로 표시하지 않는다.

  const refs = aux.data;
  const warehouses = refs ? ownWarehouses(refs) : [];

  async function confirmPlan(inputs: AllocationInput[], assigneeUserId: string) {
    if (!d || busy) return;
    setBusy(true);
    setPlanError(null);
    try {
      // 예약·운송·장터 게시·접수 상태 변경은 서버가 한 번에 처리한다. 저장 뒤에는 화면만 다시 읽는다.
      await confirmAllocation(d, assigneeUserId, inputs);
      setNotice('배정을 확정했어요. 실무자의 오늘 할 일에 작업이 생겼어요.');
      donation.reload();
      aux.reload();
    } catch (e) {
      setPlanError(e instanceof Error ? e.message : '배정을 저장하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function submitDialog(e: React.FormEvent) {
    e.preventDefault();
    if (!d || busy) return;
    if (!text.trim()) {
      setDialogError(dialog === 'reject' ? '반려 사유를 입력하세요.' : '장터에 올리는 사유를 입력하세요.');
      return;
    }
    setBusy(true);
    setDialogError(null);
    try {
      if (dialog === 'reject') {
        await rejectDonation(d.id, text.trim());
        setNotice('반려로 처리했어요.');
      } else {
        await publishToMarket(d.id, text.trim());
        setNotice('장터에 올렸어요. 다른 업체가 가져갈 수 있어요.');
      }
      setDialog(null);
      setText('');
      donation.reload();
    } catch (err) {
      setDialogError(err instanceof Error ? err.message : '처리하지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  async function withdraw(target: Donation) {
    if (busy) return;
    setBusy(true);
    try {
      await withdrawFromMarket(target.id);
      setNotice('장터에서 내렸어요. 다시 접수 상태예요.');
      donation.reload();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : '장터에서 내리지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  const openDialog = (kind: 'reject' | 'market') => {
    setText('');
    setDialogError(null);
    setDialog(kind);
  };

  const showUnallocated = d !== null && d.unallocatedQuantity > 0 && d.status !== 'received' && d.status !== 'rejected';

  return (
    <>
      <div className="mb-3">
        <BackButton fallback="/donations" />
      </div>
      <PageHeader title={d ? d.itemName : '기부 상세'} subtitle={d ? `${d.donorName} · ${fmtDateTime(d.createdAt)} 접수` : undefined} />

      <p aria-live="polite" className="mb-3 min-h-5 text-sm text-fx-success">
        {notice}
      </p>

      {donation.error && <ErrorState message={`기부 건을 불러오지 못했어요. ${donation.error}`} onRetry={donation.reload} />}
      {donation.loading && !d && <Skeleton rows={3} />}

      {d && (
        <div className="donation-detail-layout grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <div className="flex flex-col gap-4">
            <DonationFacts donation={d} />

            <AiSummaryBox
              summary={ai.summary ?? d.aiSummary}
              onRetry={ai.request}
              onRefresh={ai.refresh}
              refreshing={ai.refreshing}
              requesting={ai.requesting}
              error={ai.error}
              slow={ai.slow}
            />
          </div>

          <div className="flex flex-col gap-4">
            {d.status === 'received' && (
              <>
                {aux.error && <ErrorState message={`창고·차량 정보를 불러오지 못했어요. ${aux.error}`} onRetry={aux.reload} />}
                {aux.loading && !refs && <Skeleton rows={2} />}
                {refs && (
                  <AllocationPlanner
                    key={`${d.id}-${warehouses.map((w) => w.zones.map((z) => z.reservedBoxes + z.usedBoxes).join()).join()}`}
                    donation={d}
                    warehouses={warehouses}
                    vehicles={refs.vehicles}
                    staff={assigneeStaff(refs)}
                    destinations={shipDestinations(refs)}
                    busy={busy}
                    error={planError}
                    onConfirm={confirmPlan}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={btnGhost} onClick={() => openDialog('market')}>
                    전량 장터에 올리기
                  </button>
                  <button type="button" className={btnDanger} onClick={() => openDialog('reject')}>
                    반려
                  </button>
                </div>
              </>
            )}

            {d.allocations.length > 0 && (
              <section className={`${card} p-4`} aria-label="배정 내역">
                <h2 className={`${sectionTitle} mb-3`}>배정 내역</h2>
                {showUnallocated && (
                  <p className="mb-3 text-sm text-fx-warning">
                    배정되지 않은 수량 {fmtNum(d.unallocatedQuantity)}
                    {d.unit}이 남아 있어요. 보류된 수량은 완료로 보지 않아요.
                  </p>
                )}
                <ul className="flex flex-col gap-3">
                  {d.allocations.map((a) => (
                    <li key={a.id} className="flex flex-col gap-1 border-b border-fx-border pb-3 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="min-w-0 font-medium">
                          <span className="mr-2 text-xs font-normal text-fx-text-muted">{ALLOCATION_LABEL[a.kind]}</span>
                          {a.kind === 'store' ? a.warehouseName : a.kind === 'ship' ? a.destination : '다른 업체가 가져가요'}
                        </p>
                        <Pill tone={a.status === 'done' ? 'success' : 'muted'}>{a.status === 'done' ? doneLabel[a.kind] : '대기'}</Pill>
                      </div>
                      <p className="text-sm tabular-nums">
                        계획 {fmtNum(a.quantity)}
                        {d.unit} · {a.boxes}박스
                        {a.status === 'done' && a.actualQuantity !== null && (
                          <span className="text-fx-text-muted">
                            {' '}
                            → 실제 {fmtNum(a.actualQuantity)}
                            {d.unit}
                          </span>
                        )}
                      </p>
                      {allocationMeta(a) && <p className="text-xs text-fx-text-muted">{allocationMeta(a)}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(d.distributions.length > 0 || d.allocations.some((a) => a.kind !== 'market' && a.status === 'done')) && (
              <section className={`${card} p-4`} aria-label="전달 내역">
                <h2 className={`${sectionTitle} mb-3`}>전달 내역</h2>
                {d.distributions.length === 0 ? (
                  <p className="text-sm text-fx-text-muted">입고·인계는 끝났지만 받는 분께 전달한 기록은 아직 없어요.</p>
                ) : (
                  <ul className="flex flex-col gap-3">
                    {d.distributions.map((g) => {
                      const from = d.allocations.find((a) => a.id === g.allocationId);
                      return (
                        <li key={g.id} className="flex items-start justify-between gap-3 border-b border-fx-border pb-3 last:border-0 last:pb-0">
                          <div className="min-w-0">
                            <p className="font-medium">{g.programName}</p>
                            <p className="text-xs text-fx-text-muted">
                              {[g.orgName, from && `${ALLOCATION_LABEL[from.kind]} 물량`, fmtDateTime(g.at)].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="shrink-0 text-right text-sm tabular-nums">
                            <span className="block font-semibold">{fmtNum(g.recipients)}명</span>
                            <span className="block text-fx-text-muted">
                              {fmtNum(g.quantity)}
                              {d.unit}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {d.status === 'market' && (
              <div>
                <button type="button" className={btnGhost} disabled={busy} onClick={() => withdraw(d)}>
                  장터에서 내리기
                </button>
              </div>
            )}
            {d.status === 'rejected' && d.rejectReason && <p className="text-fx-error">반려 사유: {d.rejectReason}</p>}
          </div>
        </div>
      )}

      <Dialog open={dialog !== null} onClose={() => setDialog(null)} title={dialog === 'reject' ? '기부 반려' : '전량 장터에 올리기'}>
        <form onSubmit={submitDialog} className="flex flex-col gap-3">
          <Field label={dialog === 'reject' ? '반려 사유' : '장터 등록 사유'} htmlFor="dlg-text" error={dialogError ?? undefined}>
            <textarea id="dlg-text" rows={3} className={`${inputCls} py-2`} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className={btnGhost} onClick={() => setDialog(null)}>
              취소
            </button>
            <button type="submit" className={dialog === 'reject' ? btnDanger : btnPrimary} disabled={busy}>
              {busy ? '처리 중…' : dialog === 'reject' ? '반려' : '장터에 올리기'}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
