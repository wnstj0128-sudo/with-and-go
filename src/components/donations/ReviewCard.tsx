import { useState } from 'react';
import { REVIEW_LABEL } from '../../api/types';
import type { Review, Staff } from '../../api/types';
import { Pill } from '../common/Badge';
import { fmtDateTime } from '../common/format';
import { btnPrimary, card, Field, inputCls, sectionTitle } from '../common/ui';

interface Props {
  review: Review;
  editable: boolean;
  staff: Staff[];
  onSubmit: (status: 'ok' | 'fail', reason: string, by: string) => Promise<void>;
}

const TONE = { unchecked: 'warning', ok: 'success', fail: 'error' } as const;

export function ReviewCard({ review, editable, staff, onSubmit }: Props) {
  const [choice, setChoice] = useState<'ok' | 'fail'>('ok');
  const [reason, setReason] = useState('');
  const [by, setBy] = useState(staff[0]?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (choice === 'fail' && !reason.trim()) {
      setError('부적합 사유를 입력해 주세요.');
      return;
    }
    if (!by) {
      setError('확인자를 선택해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(choice, reason, by);
    } catch (err) {
      setError(err instanceof Error ? err.message : '기록하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <section className={`${card} flex flex-col gap-3 p-4`} aria-label="적합성 검토">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className={sectionTitle}>식품 적합성 검토</h2>
        <Pill tone={TONE[review.status]}>{REVIEW_LABEL[review.status]}</Pill>
      </div>

      {review.status !== 'unchecked' && (
        <p className="text-sm text-fx-text-muted">
          {review.by} 확인 · <span className="tabular-nums">{review.at ? fmtDateTime(review.at) : ''}</span>
          {review.reason && ` · ${review.reason}`}
        </p>
      )}

      {review.status === 'unchecked' && !editable && <p className="text-sm text-fx-text-muted">아직 검토가 기록되지 않았어요.</p>}

      {review.status === 'unchecked' && editable && (
        <form onSubmit={submit} noValidate className="flex flex-col gap-3">
          <div role="radiogroup" aria-label="검토 결과" className="grid grid-cols-2 gap-2">
            {(['ok', 'fail'] as const).map((v) => (
              <label
                key={v}
                className={`flex min-h-12 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium focus-within:outline-2 focus-within:outline-fx-primary ${
                  choice === v ? (v === 'ok' ? 'border-fx-success text-fx-success' : 'border-fx-error text-fx-error') : 'border-fx-border text-fx-text-muted'
                }`}
              >
                <input type="radio" name="review" className="sr-only" checked={choice === v} onChange={() => setChoice(v)} />
                {REVIEW_LABEL[v]}
              </label>
            ))}
          </div>
          <Field label={choice === 'fail' ? '부적합 사유' : '메모 (선택)'} htmlFor="review-reason">
            <input id="review-reason" className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="확인자" htmlFor="review-by">
            <select id="review-by" className={inputCls} value={by} onChange={(e) => setBy(e.target.value)}>
              {staff.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} · {s.role}
                </option>
              ))}
            </select>
          </Field>
          {error && (
            <p role="alert" className="text-sm text-fx-error">
              {error}
            </p>
          )}
          <button type="submit" className={btnPrimary} disabled={saving}>
            {saving ? '기록 중…' : '검토 기록'}
          </button>
        </form>
      )}
    </section>
  );
}
