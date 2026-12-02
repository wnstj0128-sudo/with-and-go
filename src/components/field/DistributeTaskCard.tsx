import { useState } from 'react';
import { distributedOf, remainingOf } from '../../api/types';
import type { Allocation, Donation, Program } from '../../api/types';
import { fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { Select } from '../common/Select';
import { btnPrimaryLg, Field, inputLg } from '../common/ui';
import { TaskFrame } from './TaskFrame';

interface Props {
  donation: Donation;
  allocation: Allocation;
  programs: Program[];
  onGive: (input: { programId: string; quantity: number; recipients: number }) => Promise<void>;
}

// 입고·인계가 끝난 물량을 받는 분들께 전달한 기록. 받는 사람의 개인 정보 없이 인원 수만 적는다.
export function DistributeTaskCard({ donation: d, allocation: a, programs, onGive }: Props) {
  const left = remainingOf(a);
  const [programId, setProgramId] = useState(programs[0]?.id ?? '');
  const [qty, setQty] = useState(String(left));
  const [people, setPeople] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = Number(qty);
    const n = Number(people);
    if (!programId) {
      setError('나눔 사업을 선택해 주세요.');
      return;
    }
    if (!Number.isInteger(q) || q < 1 || q > left) {
      setError(`전달 수량은 1~${left} 사이의 정수예요.`);
      return;
    }
    if (!Number.isInteger(n) || n < 1) {
      setError('받는 인원을 1명 이상 입력해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onGive({ programId, quantity: q, recipients: n });
    } catch (err) {
      setError(err instanceof Error ? err.message : '저장하지 못했어요. 입력값은 그대로 두었으니 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <TaskFrame tone="give" storage={d.storageType} onSubmit={submit}>
      <div>
        <p className="text-lg font-semibold">{d.itemName}</p>
        <p className="tabular-nums text-fx-text-muted">
          도착 {fmtNum(a.actualQuantity ?? 0)}
          {d.unit} · 전달 {fmtNum(distributedOf(d, a.id))}
          {d.unit} · 남음 {fmtNum(left)}
          {d.unit}
        </p>
      </div>
      <p className="flex items-start gap-2 text-sm">
        <Icon name="pin" className="mt-0.5 size-4 shrink-0 text-fx-text-muted" />
        {a.kind === 'store' ? `${a.warehouseName} 재고` : `${a.destination} 도착분`}
      </p>
      {programs.length === 0 ? (
        <p className="text-sm text-fx-text-muted">이 기관에 등록된 나눔 사업이 없어요.</p>
      ) : (
        <>
          <Field label="나눔 사업" htmlFor={`gp-${a.id}`}>
            <Select
              id={`gp-${a.id}`}
              value={programId}
              onChange={setProgramId}
              options={programs.map((p) => ({ value: p.id, label: `${p.name} · ${p.group}` }))}
            />
          </Field>
          <Field label={`전달 수량(${d.unit})`} htmlFor={`gq-${a.id}`}>
            <input id={`gq-${a.id}`} type="number" inputMode="numeric" min={1} max={left} className={inputLg} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="받는 인원(명)" htmlFor={`gn-${a.id}`} hint="개인 정보 없이 인원 수만 기록해요.">
            <input id={`gn-${a.id}`} type="number" inputMode="numeric" min={1} className={inputLg} value={people} onChange={(e) => setPeople(e.target.value)} />
          </Field>
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
      <button type="submit" className={btnPrimaryLg} disabled={saving || programs.length === 0}>
        {saving ? '저장 중…' : '전달 기록'}
      </button>
    </TaskFrame>
  );
}
