import { useState } from 'react';
import { STORAGE_LABEL } from '../../api/types';
import type { Allocation, Donation } from '../../api/types';
import { fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { btnPrimaryLg, Field, inputCls, inputLg } from '../common/ui';
import { TaskFrame } from './TaskFrame';

interface Props {
  donation: Donation;
  allocation: Allocation;
  onDone: (quantity: number, note: string) => Promise<void>;
}

export function StoreTaskCard({ donation: d, allocation: a, onDone }: Props) {
  const [qty, setQty] = useState(String(a.quantity));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = Number(qty);
  const diff = n - a.quantity;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(n) || n < 1 || n > a.quantity) {
      setError(`실제 수량은 1~${a.quantity} 사이의 정수예요. 초과 입고는 관리자 확인이 필요해요.`);
      return;
    }
    if (n !== a.quantity && !note.trim()) {
      setError('계획과 다르면 차이 사유를 입력해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onDone(n, note);
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했어요. 입력값은 그대로 두었으니 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  return (
    <TaskFrame tone="store" storage={d.storageType} onSubmit={submit}>
      <div>
        <p className="text-lg font-semibold">{d.itemName}</p>
        <p className="tabular-nums text-fx-text-muted">
          계획 {fmtNum(a.quantity)}
          {d.unit} · {a.boxes}박스
        </p>
      </div>
      <p className="flex items-start gap-2 text-sm">
        <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-fx-text-muted" />
        {a.warehouseName} · {STORAGE_LABEL[d.storageType]} 구역
      </p>
      <Field label={`실제 입고 수량(${d.unit})`} htmlFor={`q-${a.id}`}>
        <input id={`q-${a.id}`} type="number" inputMode="numeric" min={1} max={a.quantity} className={inputLg} value={qty} onChange={(e) => setQty(e.target.value)} />
      </Field>
      {Number.isFinite(diff) && diff !== 0 && (
        <Field label={`차이 사유 (계획 대비 ${diff > 0 ? '+' : ''}${diff})`} htmlFor={`n-${a.id}`}>
          <input id={`n-${a.id}`} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      )}
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
      <button type="submit" className={btnPrimaryLg} disabled={saving}>
        {saving ? '저장 중…' : '입고 완료'}
      </button>
    </TaskFrame>
  );
}
