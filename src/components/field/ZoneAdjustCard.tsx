import { useState } from 'react';
import { ADJUST_LABEL, STORAGE_LABEL } from '../../api/types';
import type { AdjustKind, InventoryLot, Zone } from '../../api/types';
import { freeBoxes } from '../../api/warehouses';
import { Chips } from '../common/Chips';
import { Pill } from '../common/Badge';
import { fmtDate, fmtDateTime, fmtNum, isStale } from '../common/format';
import { UsageBar } from '../common/UsageBar';
import { btnGhostLg, btnPrimaryLg, card, Field, inputCls, inputLg } from '../common/ui';

interface Props {
  zone: Zone;
  /** 이 구역에 실제로 놓인 품목 재고 */
  lots: InventoryLot[];
  onAudit: (newUsed: number, reason: string) => Promise<void>;
  onLoss: (items: { lotId: string; quantity: number }[], reason: string) => Promise<void>;
}

export function ZoneAdjustCard({ zone: z, lots, onAudit, onLoss }: Props) {
  const max = z.capacityBoxes - z.reservedBoxes;
  const [used, setUsed] = useState(String(z.usedBoxes));
  const [reason, setReason] = useState('');
  const [kind, setKind] = useState<AdjustKind>('audit');
  const [loss, setLoss] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const n = Number(used);
  const changed = used !== '' && n !== z.usedBoxes;
  const step = (delta: number) => setUsed(String(Math.min(max, Math.max(0, (Number.isFinite(n) ? n : 0) + delta))));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (kind === 'audit') {
      if (!Number.isInteger(n) || n < 0 || n > max) {
        setError(`적재량은 0~${max}박스 사이의 정수예요.`);
        return;
      }
      if (!reason.trim()) {
        setError('변경 사유를 입력해 주세요.');
        return;
      }
      setSaving(true);
      setError(null);
      try {
        await onAudit(n, reason);
        setReason('');
      } catch (err) {
        setError(err instanceof Error ? err.message : '저장하지 못했어요. 입력값은 그대로 두었어요.');
      } finally {
        setSaving(false);
      }
      return;
    }
    const items: { lotId: string; quantity: number }[] = [];
    for (const lot of lots) {
      const raw = (loss[lot.id] ?? '').trim();
      if (raw === '' || raw === '0') continue;
      const q = Number(raw);
      if (!Number.isInteger(q) || q < 1 || q > lot.quantity) {
        setError(`${lot.itemName} 수량은 1~${fmtNum(lot.quantity)} 사이의 정수예요.`);
        return;
      }
      items.push({ lotId: lot.id, quantity: q });
    }
    if (items.length === 0) {
      setError('폐기·손실한 품목의 수량을 입력해 주세요.');
      return;
    }
    if (!reason.trim()) {
      setError('변경 사유를 입력해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onLoss(items, reason);
      setReason('');
      setLoss({});
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했어요. 입력값은 그대로 두었어요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${card} flex flex-col gap-3 p-4`} noValidate>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">
          {STORAGE_LABEL[z.storageType]} <span className="text-sm font-normal text-fx-text-muted">{z.tempRange}</span>
        </h3>
        <span className="text-sm tabular-nums text-fx-text-muted">여력 {freeBoxes(z)}박스</span>
      </div>
      <UsageBar storageType={z.storageType} capacity={z.capacityBoxes} used={z.usedBoxes} reserved={z.reservedBoxes} />
      <p className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-fx-text-muted">
        총 {z.capacityBoxes} · 적재 {z.usedBoxes} · 예약 {z.reservedBoxes} · 확인 {fmtDateTime(z.updatedAt)}
        {z.updatedBy ? ` ${z.updatedBy}` : ''}
        {isStale(z.updatedAt) && <Pill tone="warning">확인 필요</Pill>}
      </p>

      <Chips
        label="기록 종류"
        value={kind}
        onChange={(v) => {
          setKind(v);
          setError(null);
        }}
        options={[
          { value: 'audit', label: '공간 실사(품목 수량은 별도)' },
          { value: 'loss', label: ADJUST_LABEL.loss },
        ]}
      />

      {kind === 'audit' ? (
        <>
          <p className="text-xs text-fx-text-muted">창고 공간에 쌓인 박스 수만 바꿔요. 품목별 재고 수량은 바뀌지 않아요.</p>
          <Field label="실제 적재량(박스)" htmlFor={`used-${z.id}`}>
            <div className="flex gap-2">
              <button type="button" className={`${btnGhostLg} w-14 px-0 text-xl`} aria-label="1박스 줄이기" onClick={() => step(-1)}>
                −
              </button>
              <input
                id={`used-${z.id}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={max}
                className={`${inputLg} text-center`}
                value={used}
                onChange={(e) => setUsed(e.target.value)}
              />
              <button type="button" className={`${btnGhostLg} w-14 px-0 text-xl`} aria-label="1박스 늘리기" onClick={() => step(1)}>
                +
              </button>
            </div>
          </Field>
        </>
      ) : lots.length === 0 ? (
        <p className="text-sm text-fx-text-muted">이 구역에 기록된 품목 재고가 없어요. 폐기·손실은 품목 재고를 골라 기록해요.</p>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="폐기·손실 품목">
          {lots.map((lot) => (
            <li key={lot.id} className="flex flex-col gap-1 border-b border-fx-border pb-3 last:border-0 last:pb-0">
              <p className="text-sm">
                <span className="font-medium">{lot.itemName}</span>{' '}
                <span className="text-fx-text-muted">
                  {lot.code} · 소비기한 {fmtDate(lot.expiryDate)}
                </span>
              </p>
              <p className="text-xs tabular-nums text-fx-text-muted">
                현재 {fmtNum(lot.quantity)}
                {lot.unit} · {fmtNum(lot.boxes)}박스
              </p>
              <Field label={`폐기·손실 수량(${lot.unit})`} htmlFor={`loss-${lot.id}`}>
                <input
                  id={`loss-${lot.id}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={lot.quantity}
                  className={inputLg}
                  value={loss[lot.id] ?? ''}
                  onChange={(e) => setLoss((prev) => ({ ...prev, [lot.id]: e.target.value }))}
                />
              </Field>
            </li>
          ))}
        </ul>
      )}

      {(kind === 'loss' || changed) && (
        <Field label="변경 사유" htmlFor={`reason-${z.id}`}>
          <input id={`reason-${z.id}`} className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      )}
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
      <button type="submit" className={btnPrimaryLg} disabled={saving || (kind === 'audit' && !changed) || (kind === 'loss' && lots.length === 0)}>
        {saving ? '저장 중…' : kind === 'audit' ? '적재량 저장' : '폐기·손실 기록'}
      </button>
    </form>
  );
}
