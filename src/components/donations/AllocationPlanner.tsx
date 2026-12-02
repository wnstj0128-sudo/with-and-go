import { useMemo, useRef, useState } from 'react';
import { STAFF_ROLE_LABEL, STORAGE_LABEL } from '../../api/types';
import type { AllocationInput, Donation, Organization, Staff, Vehicle, Warehouse } from '../../api/types';
import { freeBoxes, recommendPlacement } from '../../api/warehouses';
import { fmtNum } from '../common/format';
import { Select } from '../common/Select';
import { btnGhost, btnPrimary, card, Field, inputCls, sectionTitle } from '../common/ui';

interface Row {
  key: number;
  kind: 'store' | 'ship';
  zoneId: string;
  destOrgId: string;
  vehicleId: string;
  quantity: string;
  scheduledAt: string;
}

interface Props {
  donation: Donation;
  warehouses: Warehouse[];
  vehicles: Vehicle[];
  staff: Staff[];
  destinations: Organization[];
  busy: boolean;
  error: string | null;
  onConfirm: (inputs: AllocationInput[], assigneeUserId: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');
// 수거 가능 시작 시각을 운송 일시의 제안값으로 쓴다. 사용자가 바꿀 수 있다.
const toLocalInput = (iso: string) => {
  const t = new Date(iso);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`;
};

export function AllocationPlanner({ donation: d, warehouses, vehicles, staff, destinations, busy, error, onConfirm }: Props) {
  const suggestion = useMemo(() => recommendPlacement(warehouses, d), [warehouses, d]);
  const nextKey = useRef(1);
  const suggestedWhen = toLocalInput(d.pickupFrom);
  const fromSuggestion = (): Row[] =>
    suggestion.assignments.map((a) => ({
      key: nextKey.current++,
      kind: 'store',
      zoneId: a.zoneId,
      destOrgId: '',
      vehicleId: '',
      quantity: String(a.quantity),
      scheduledAt: suggestedWhen,
    }));
  const [rows, setRows] = useState<Row[]>(fromSuggestion);
  const [assignee, setAssignee] = useState(staff[0]?.id ?? '');
  const [toMarket, setToMarket] = useState(true);

  const zones = useMemo(
    () =>
      warehouses.flatMap((w) =>
        w.zones.filter((z) => z.storageType === d.storageType).map((z) => ({ id: z.id, warehouseName: w.name, free: freeBoxes(z) })),
      ),
    [warehouses, d.storageType],
  );
  const freeTotal = zones.reduce((s, z) => s + z.free, 0);
  const fitVehicles = useMemo(() => vehicles.filter((v) => v.supports.includes(d.storageType)), [vehicles, d.storageType]);

  // 수량을 박스로 환산한 값. 박스당 수량(perBox)으로 올림한다.
  const boxesOf = (q: number) => (Number.isFinite(q) && q > 0 ? Math.ceil(q / d.perBox) : 0);
  const qtyText = (q: number) => `${fmtNum(q)}${d.unit} (${fmtNum(boxesOf(q))}박스)`;
  const boxHint = (r: Row): string | undefined => {
    const q = Number(r.quantity);
    if (!Number.isInteger(q) || q < 1) return undefined;
    const b = boxesOf(q);
    if (r.kind === 'store') {
      const z = zones.find((x) => x.id === r.zoneId);
      return z ? `${fmtNum(b)}박스 · 구역 여력 ${fmtNum(z.free)}박스` : `${fmtNum(b)}박스`;
    }
    const v = fitVehicles.find((x) => x.id === r.vehicleId);
    return v ? `${fmtNum(b)}박스 · 차량 적재 한도 ${fmtNum(v.capacityBoxes)}박스` : `${fmtNum(b)}박스`;
  };

  const errors = useMemo(() => {
    const errs: Record<number, string> = {};
    const used: Record<string, number> = {};
    for (const r of rows) {
      const q = Number(r.quantity);
      const boxes = Math.ceil(q / d.perBox);
      if (!Number.isInteger(q) || q < 1) {
        errs[r.key] = '수량은 1 이상의 정수예요.';
        continue;
      }
      if (r.kind === 'store') {
        const z = zones.find((x) => x.id === r.zoneId);
        if (!z) {
          errs[r.key] = '보관 구역을 선택하세요.';
          continue;
        }
        used[z.id] = (used[z.id] ?? 0) + boxes;
        if (used[z.id] > z.free) errs[r.key] = `${z.warehouseName} 여력(${z.free}박스)을 넘어요.`;
      } else {
        const v = fitVehicles.find((x) => x.id === r.vehicleId);
        if (!r.destOrgId) errs[r.key] = '도착 기관을 선택하세요.';
        else if (!v) errs[r.key] = '차량을 선택하세요.';
        else if (boxes > v.capacityBoxes) errs[r.key] = `${v.plate} 적재 한도(${v.capacityBoxes}박스)를 넘어요.`;
        else if (!r.scheduledAt || Number.isNaN(new Date(r.scheduledAt).getTime())) errs[r.key] = '운송 일시를 입력하세요.';
      }
    }
    return errs;
  }, [rows, zones, fitVehicles, d.perBox]);

  const total = rows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const assignedBoxes = rows.reduce((s, r) => s + boxesOf(Number(r.quantity)), 0);
  const remaining = d.quantity - total;
  const marketQty = toMarket && remaining > 0 ? remaining : 0;
  const canSubmit = rows.length > 0 && Object.keys(errors).length === 0 && remaining >= 0 && !busy && assignee !== '';

  const patch = (key: number, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const inputs: AllocationInput[] = rows.map((r) => ({
      kind: r.kind,
      quantity: Number(r.quantity),
      zoneId: r.kind === 'store' ? r.zoneId : null,
      destinationOrgId: r.kind === 'ship' ? r.destOrgId : null,
      vehicleId: r.kind === 'ship' ? r.vehicleId : null,
      scheduledAt: r.kind === 'ship' ? new Date(r.scheduledAt).toISOString() : null,
    }));
    if (marketQty > 0) {
      inputs.push({ kind: 'market', quantity: marketQty, zoneId: null, destinationOrgId: null, vehicleId: null, scheduledAt: null });
    }
    onConfirm(inputs, assignee);
  };

  const short = freeTotal < d.boxes;
  const segCls = (on: boolean) =>
    `flex min-h-11 flex-1 items-center justify-center rounded-lg border text-sm font-medium focus-visible:outline-2 focus-visible:outline-fx-primary ${
      on ? 'border-fx-primary bg-fx-primary-soft' : 'border-fx-border text-fx-text-muted'
    }`;

  return (
    <form onSubmit={submit} className={`${card} flex flex-col gap-4 p-4`} aria-label="배정 계획">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className={sectionTitle}>배정 계획</h2>
        <button type="button" className={btnGhost} onClick={() => setRows(fromSuggestion())}>
          추천대로 채우기
        </button>
      </div>

      <div className={`rounded-lg border px-3 py-2.5 text-sm ${short ? 'border-fx-warning' : 'border-fx-border'}`}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 tabular-nums">
          <dt className="text-fx-text-muted">필요</dt>
          <dd>
            <span className="font-semibold">{fmtNum(d.boxes)}박스</span>
            <span className="text-fx-text-muted">
              {' '}
              ({fmtNum(d.quantity)}
              {d.unit} · 박스당 {fmtNum(d.perBox)}
              {d.unit})
            </span>
          </dd>
          <dt className="text-fx-text-muted">{STORAGE_LABEL[d.storageType]} 구역 여력</dt>
          <dd className={`font-semibold ${short ? 'text-fx-warning' : 'text-fx-success'}`}>{fmtNum(freeTotal)}박스</dd>
          {suggestion.assignments.length > 0 && (
            <>
              <dt className="text-fx-text-muted">추천 배치</dt>
              <dd>{suggestion.assignments.map((a) => `${a.warehouseName} ${fmtNum(a.boxes)}박스`).join(', ')}</dd>
            </>
          )}
        </dl>
        {short && (
          <p className="mt-2 text-fx-text-muted">
            우리 창고만으로는 {fmtNum(suggestion.unplacedBoxes)}박스를 둘 곳이 없어요. 여력만큼 받고 나머지는 전달 기관으로 운송하거나 장터에 올릴 수 있어요.
          </p>
        )}
      </div>

      <ul className="flex flex-col gap-3">
        {rows.map((r, idx) => (
          <li key={r.key} className="rounded-lg border border-fx-border p-3">
            <div className="flex flex-col gap-3">
              <div role="group" aria-label={`${idx + 1}번 배정 구분`} className="flex gap-2">
                <button type="button" aria-pressed={r.kind === 'store'} className={segCls(r.kind === 'store')} onClick={() => patch(r.key, { kind: 'store' })}>
                  우리 창고 보관
                </button>
                <button type="button" aria-pressed={r.kind === 'ship'} className={segCls(r.kind === 'ship')} onClick={() => patch(r.key, { kind: 'ship' })}>
                  기관으로 운송
                </button>
              </div>

              {r.kind === 'store' ? (
                <Field label="보관 구역" htmlFor={`zone-${r.key}`}>
                  <Select
                    id={`zone-${r.key}`}
                    value={r.zoneId}
                    onChange={(v) => patch(r.key, { zoneId: v })}
                    options={zones.map((z) => ({ value: z.id, label: `${z.warehouseName} · 여력 ${z.free}박스`, disabled: z.free === 0 }))}
                  />
                </Field>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="도착 기관" htmlFor={`dest-${r.key}`}>
                    <Select
                      id={`dest-${r.key}`}
                      value={r.destOrgId}
                      onChange={(v) => patch(r.key, { destOrgId: v })}
                      options={destinations.map((o) => ({ value: o.id, label: o.name }))}
                    />
                  </Field>
                  <Field label="차량" htmlFor={`veh-${r.key}`}>
                    <Select
                      id={`veh-${r.key}`}
                      value={r.vehicleId}
                      onChange={(v) => patch(r.key, { vehicleId: v })}
                      options={fitVehicles.map((v) => ({ value: v.id, label: `${v.plate} · ${v.label}` }))}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="운송 일시" htmlFor={`when-${r.key}`} hint="수거 가능 시작 시각을 제안해요. 바꿀 수 있어요.">
                      <input
                        id={`when-${r.key}`}
                        type="datetime-local"
                        className={`${inputCls} min-h-12`}
                        value={r.scheduledAt}
                        onChange={(e) => patch(r.key, { scheduledAt: e.target.value })}
                      />
                    </Field>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <Field label={`수량(${d.unit})`} htmlFor={`qty-${r.key}`} hint={boxHint(r)}>
                    <input
                      id={`qty-${r.key}`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      className={`${inputCls} tabular-nums`}
                      value={r.quantity}
                      onChange={(e) => patch(r.key, { quantity: e.target.value })}
                    />
                  </Field>
                </div>
                <button type="button" className={`${btnGhost} mt-7`} aria-label={`${idx + 1}번 배정 삭제`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                  삭제
                </button>
              </div>
            </div>
            {errors[r.key] && (
              <p role="alert" className="mt-2 text-sm text-fx-error">
                {errors[r.key]}
              </p>
            )}
          </li>
        ))}
      </ul>

      <button
        type="button"
        className={btnGhost}
        onClick={() =>
          setRows((rs) => [
            ...rs,
            { key: nextKey.current++, kind: 'store', zoneId: '', destOrgId: '', vehicleId: '', quantity: String(Math.max(0, remaining)), scheduledAt: suggestedWhen },
          ])
        }
      >
        배정 추가
      </button>

      {remaining > 0 && (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border border-fx-border p-3 text-sm focus-within:outline-2 focus-within:outline-fx-primary">
          <input type="checkbox" className="mt-0.5 size-5 accent-fx-primary" checked={toMarket} onChange={(e) => setToMarket(e.target.checked)} />
          <span>
            남은 <span className="font-semibold tabular-nums">{qtyText(remaining)}</span>를 장터에 올려 다른 업체가 가져가게 하기
            <span className="block text-fx-text-muted">끄면 이 수량은 받지 않고 보류해요.</span>
          </span>
        </label>
      )}

      <p className={`text-sm tabular-nums ${remaining < 0 ? 'text-fx-error' : 'text-fx-text-muted'}`} aria-live="polite">
        우리 배정 {fmtNum(total)}
        {d.unit} ({fmtNum(assignedBoxes)}박스)
        {marketQty > 0 && ` · 장터 ${qtyText(marketQty)}`} / 기부 {qtyText(d.quantity)}
        {remaining < 0 && ' · 기부 수량을 넘었어요'}
      </p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label="담당 실무자" htmlFor="assignee" hint={staff.length === 0 ? '배정할 수 있는 담당 실무자가 없어요.' : undefined}>
          <Select
            id="assignee"
            value={assignee}
            onChange={setAssignee}
            options={staff.map((s) => ({ value: s.id, label: `${s.name} · ${STAFF_ROLE_LABEL[s.role]}` }))}
          />
        </Field>
        <button type="submit" className={btnPrimary} disabled={!canSubmit}>
          {busy ? '저장 중…' : '배정 확정'}
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
    </form>
  );
}
