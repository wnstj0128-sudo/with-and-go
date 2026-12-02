import { useState } from 'react';
import { SHIPMENT_NEXT_ACTION } from '../../api/types';
import type { Shipment } from '../../api/types';
import { fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';
import { ShipmentTimeline } from '../common/ShipmentTimeline';
import { btnPrimaryLg, Field, inputCls, inputLg } from '../common/ui';
import { TaskFrame } from './TaskFrame';

interface Props {
  shipment: Shipment;
  onAdvance: (note: string, quantity: number) => Promise<void>;
}

export function ShipTaskCard({ shipment: s, onAdvance }: Props) {
  const [note, setNote] = useState('');
  const [qty, setQty] = useState(String(s.quantity));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finishing = s.status === 'in_transit' || s.status === 'delivered';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = Number(qty);
    if (finishing) {
      if (!Number.isInteger(q) || q < 1 || q > s.quantity) {
        setError(`인계 수량은 1~${s.quantity} 사이의 정수예요.`);
        return;
      }
      if (q !== s.quantity && !note.trim()) {
        setError('계획과 다르면 차이 사유를 입력해 주세요.');
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await onAdvance(note, q);
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했어요. 다시 시도해 주세요.');
      setSaving(false);
    }
  };

  return (
    <TaskFrame tone="ship" storage={s.storageType} onSubmit={submit}>
      <div>
        <p className="text-lg font-semibold">{s.itemName}</p>
        <p className="tabular-nums text-fx-text-muted">
          계획 {fmtNum(s.quantity)}개 · {s.boxes}박스
        </p>
      </div>
      <p className="flex items-start gap-2 text-sm">
        <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-fx-text-muted" />
        <span>
          {s.fromAddress} <span aria-hidden="true">→</span> <span className="sr-only">에서</span> {s.toName}
        </span>
      </p>
      <p className="text-sm text-fx-text-muted">
        {s.plate} · {s.driverName ?? '기사 미배정'} · <PhoneLink phone={s.driverPhone} />
      </p>
      <ShipmentTimeline shipment={s} />
      {finishing && (
        <Field label="실제 인계 수량(개)" htmlFor={`sq-${s.id}`}>
          <input id={`sq-${s.id}`} type="number" inputMode="numeric" min={1} max={s.quantity} className={inputLg} value={qty} onChange={(e) => setQty(e.target.value)} />
        </Field>
      )}
      <Field label={finishing && Number(qty) !== s.quantity ? '차이 사유' : '메모 (선택)'} htmlFor={`sn-${s.id}`}>
        <input id={`sn-${s.id}`} className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
      <button type="submit" className={btnPrimaryLg} disabled={saving}>
        {saving ? '저장 중…' : SHIPMENT_NEXT_ACTION[s.status]}
      </button>
    </TaskFrame>
  );
}
