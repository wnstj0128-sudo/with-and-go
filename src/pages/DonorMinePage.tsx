import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cancelPersonalDonation, getMyDonation, listMyDonations } from '../api/donor';
import type { PersonalDonation } from '../api/donor';
import { Dialog } from '../components/common/Dialog';
import { notifyDonationCreated } from '../components/common/donationSignal';
import { DONATION_STATUS_LABEL } from '../api/types';
import { Icon } from '../components/common/Icon';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { btnDanger, btnGhost, btnPrimary, card, Field, inputCls } from '../components/common/ui';
import { useResource } from '../components/common/useResource';
import { DonorDonationCard } from '../components/donor/DonorDonationCard';

interface Created {
  id: string;
  code: string;
  orgName: string;
  summary: string;
}

export function DonorMinePage() {
  const location = useLocation();
  const raw = (location.state as { created?: Partial<Created> } | null)?.created;
  const created: Created | null =
    raw && typeof raw.id === 'string' && typeof raw.code === 'string'
      ? { id: raw.id, code: raw.code, orgName: raw.orgName ?? '', summary: raw.summary ?? '' }
      : null;
  const createdId = created?.id ?? null;

  // 로그인한 개인의 전체 접수. 기부받을 기관 선택과 무관하다.
  const list = useResource(() => listMyDonations(), []);
  // 방금 접수한 건을 서버에서 다시 읽어 접수가 실제로 저장됐는지 확인한다. 실패해도 접수 자체를 실패로 바꾸지 않는다.
  const check = useResource(() => (createdId ? getMyDonation(createdId) : Promise.resolve(null)), [createdId]);

  const cancelInFlight = useRef(false);
  const [target, setTarget] = useState<PersonalDonation | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  function openCancel(d: PersonalDonation) {
    setTarget(d);
    setReason('');
    setCancelError(null);
  }

  async function confirmCancel() {
    if (!target || cancelInFlight.current) return;
    cancelInFlight.current = true;
    setSaving(true);
    setCancelError(null);
    try {
      await cancelPersonalDonation(target.id, reason);
      notifyDonationCreated();
      setDone(`${target.itemName} 접수를 취소했어요.`);
      setTarget(null);
      list.reload();
    } catch (e) {
      // 입력한 사유는 그대로 두고 다시 시도할 수 있게 한다.
      setCancelError(e instanceof Error ? e.message : '취소하지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      cancelInFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="내 기부" />

      <div aria-live="polite">
        {done && (
          <div role="status" className={`${card} mb-4 flex items-start gap-3 p-4`}>
            <Icon name="check" className="mt-0.5 size-5 shrink-0 text-fx-text-muted" />
            <p className="text-sm font-medium">{done}</p>
          </div>
        )}
      </div>


      {created && (
        <div role="status" className={`${card} mb-4 flex items-start gap-3 border-fx-success p-4`}>
          <Icon name="check" className="mt-0.5 size-5 shrink-0 text-fx-success" />
          <div className="min-w-0">
            <p className="font-semibold text-fx-success">접수가 완료됐어요</p>
            <p className="text-sm">
              <span className="font-medium">{created.summary}</span>
              {created.orgName && ` · ${created.orgName}`} · 접수번호 <span className="tabular-nums">{created.code}</span>
            </p>
            <p className="text-sm text-fx-text-muted">기관이 내용을 확인한 뒤 받을 수 있는지 안내해요. 접수만으로 기부가 확정되지는 않아요.</p>
            {check.data && <p className="text-sm text-fx-text-muted">현재 상태: {DONATION_STATUS_LABEL[check.data.status]}</p>}
            {check.error && <p className="text-sm text-fx-text-muted">접수 상세는 아직 확인하지 못했어요. 아래 목록에서 다시 확인해 주세요.</p>}
          </div>
        </div>
      )}

      {list.error && <ErrorState message={`내역을 불러오지 못했어요. ${list.error}`} onRetry={list.reload} />}
      {list.loading && !list.data && <Skeleton rows={2} />}
      {list.data && list.data.length === 0 && (
        <EmptyState title="아직 접수한 기부가 없어요" hint="첫 기부를 접수하면 진행 상황이 여기에 나타나요.">
          <Link to="/donor" className={btnPrimary}>
            기부 접수하기
          </Link>
        </EmptyState>
      )}
      {list.data && list.data.length > 0 && (
        <div className="flex flex-col gap-3">
          {list.data.map((d) => (
            <DonorDonationCard key={d.id} donation={d} onCancel={openCancel} />
          ))}
        </div>
      )}
      <Dialog open={target !== null} onClose={() => (saving ? undefined : setTarget(null))} title="접수를 취소할까요?">
        <p className="text-sm">
          <span className="font-medium">{target?.itemName}</span> 접수를 취소하면 담당자에게 더 이상 전달되지 않아요. 취소한 뒤에는 되돌릴 수 없고, 다시 기부하려면 새로 접수해야 해요.
        </p>
        <Field label="취소 사유 (선택)" htmlFor="cancel-reason">
          <input
            id="cancel-reason"
            className={inputCls}
            maxLength={200}
            placeholder="예: 수량을 잘못 입력했어요"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        {cancelError && (
          <p role="alert" className="text-sm text-fx-error">
            {cancelError}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={btnGhost} onClick={() => setTarget(null)} disabled={saving}>
            돌아가기
          </button>
          <button type="button" className={btnDanger} onClick={confirmCancel} disabled={saving} aria-busy={saving}>
            {saving ? '취소하는 중…' : '접수 취소하기'}
          </button>
        </div>
      </Dialog>
    </>
  );
}
