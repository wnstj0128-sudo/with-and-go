import { useMemo, useState } from 'react';
import { STORAGE_LABEL, STORAGE_TYPES } from '../../api/types';
import type { Product, StorageType } from '../../api/types';
import type { DonorProfile, PersonalDonationInput, RecipientOrg } from '../../api/donor';
import { StorageTag } from '../common/Badge';
import { Chips } from '../common/Chips';
import { Select } from '../common/Select';
import { btnPrimaryLg, card, Field, inputCls, inputLg, sectionTitle } from '../common/ui';

const DAY = 86400000;
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (n: number) => ymd(new Date(Date.now() + n * DAY));
const UNITS = ['개', '포', '병', 'kg', '박스'];
const CUSTOM = 'custom';

type Day = 'd0' | 'd1' | 'd2';
const DAY_OFFSET: Record<Day, number> = { d0: 0, d1: 1, d2: 2 };

type Errors = Partial<Record<'item' | 'quantity' | 'perBox' | 'expiry' | 'address' | 'time' | 'name' | 'phone', string>>;

interface Props {
  /** 기부받을 기관. 바뀌어도 입력한 내용은 그대로 둔다. */
  recipient: RecipientOrg;
  donor: DonorProfile;
  products: Product[];
  onSubmit: (input: PersonalDonationInput) => Promise<void>;
}

export function DonorForm({ recipient, donor, products, onSubmit }: Props) {
  const [pick, setPick] = useState('');
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState({ name: '', storage: 'ambient' as StorageType, unit: UNITS[0], perBox: '' });
  const [quantity, setQuantity] = useState('');
  const [expiry, setExpiry] = useState('');
  // 수거 장소는 기관 주소가 아니라 기부자가 물품을 내놓는 곳이다. 자동으로 채우지 않는다.
  const [address, setAddress] = useState('');
  const [day, setDay] = useState<Day>('d1');
  const [from, setFrom] = useState('14:00');
  const [to, setTo] = useState('18:00');
  const [memo, setMemo] = useState('');
  const [name, setName] = useState(donor.name);
  const [phone, setPhone] = useState(donor.phone ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const product = products.find((p) => p.id === pick) ?? null;
  const item = useMemo(() => {
    if (pick === CUSTOM) {
      return { name: custom.name.trim(), category: '식품', storageType: custom.storage, unit: custom.unit, perBox: Number(custom.perBox) };
    }
    return product ? { name: product.name, category: product.category, storageType: product.storageType, unit: product.unit, perBox: product.perBox } : null;
  }, [pick, product, custom]);

  const shown = products.filter((p) => p.name.includes(q.trim()));
  const qty = Number(quantity);
  const boxes = item && item.perBox > 0 && Number.isInteger(qty) && qty > 0 ? Math.ceil(qty / item.perBox) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const errs: Errors = {};
    if (!item) errs.item = '기부할 품목을 선택하세요.';
    else if (pick === CUSTOM && !item.name) errs.item = '품목 이름을 입력하세요.';
    if (item && (!Number.isInteger(item.perBox) || item.perBox < 1)) errs.perBox = '박스당 수량은 1 이상의 정수예요.';
    if (!Number.isInteger(qty) || qty < 1) errs.quantity = '수량은 1 이상의 정수예요.';
    if (!expiry) errs.expiry = '소비기한을 입력하세요.';
    else if (new Date(`${expiry}T23:59:59`).getTime() < Date.now()) errs.expiry = '이미 지난 소비기한이에요.';
    if (!address.trim()) errs.address = '수거 장소를 입력하세요.';
    const date = addDays(DAY_OFFSET[day]);
    const start = new Date(`${date}T${from}:00`);
    const end = new Date(`${date}T${to}:00`);
    if (!from || !to || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) errs.time = '수거 가능 시간을 입력하세요.';
    else if (end.getTime() <= start.getTime()) errs.time = '종료 시각은 시작 시각보다 늦어야 해요.';
    else if (end.getTime() <= Date.now()) errs.time = '수거 종료 시각이 이미 지났어요. 다른 날짜를 선택하세요.';
    if (!name.trim()) errs.name = '기부자 이름을 입력하세요.';
    if (phone.replace(/\D/g, '').length < 7) errs.phone = '연락 가능한 전화번호를 입력하세요.';
    setErrors(errs);
    if (Object.keys(errs).length || !item) return;

    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        receivingOrgId: recipient.id,
        donorName: name.trim(),
        donorPhone: phone.trim(),
        productId: product?.id ?? null,
        itemName: item.name,
        category: item.category,
        storageType: item.storageType,
        quantity: qty,
        unit: item.unit,
        perBox: item.perBox,
        expiryDate: expiry,
        pickupAddress: address.trim(),
        pickupFrom: start.toISOString(),
        pickupTo: end.toISOString(),
        memo: memo.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '접수하지 못했어요. 입력값은 그대로 두었어요.');
      setSaving(false);
    }
  };

  const optCls = (on: boolean) =>
    `flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-xl border px-4 py-2 focus-within:outline-2 focus-within:outline-fx-primary ${
      on ? 'border-fx-primary bg-fx-primary-soft' : 'border-fx-border'
    }`;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <section className={`${card} flex flex-col gap-3 p-4`}>
        <h2 className={sectionTitle}>1. 어떤 물품인가요?</h2>
        <input
          type="search"
          aria-label="품목 검색"
          placeholder="품목 검색"
          className={`${inputCls} min-h-12`}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <div role="radiogroup" aria-label="품목" className="grid max-h-80 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {shown.map((p) => (
            <label key={p.id} className={optCls(pick === p.id)}>
              <input type="radio" name="product" className="sr-only" checked={pick === p.id} onChange={() => setPick(p.id)} />
              <span className="min-w-0">
                <span className="block font-medium">{p.name}</span>
                <span className="block text-xs text-fx-text-muted">
                  박스당 {p.perBox}
                  {p.unit}
                </span>
              </span>
              <StorageTag type={p.storageType} />
            </label>
          ))}
          <label className={optCls(pick === CUSTOM)}>
            <input type="radio" name="product" className="sr-only" checked={pick === CUSTOM} onChange={() => setPick(CUSTOM)} />
            <span className="font-medium">목록에 없는 품목 직접 입력</span>
          </label>
        </div>
        {pick === CUSTOM && (
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-fx-border p-3 sm:grid-cols-2">
            <Field label="품목 이름" htmlFor="c-name">
              <input id="c-name" className={inputCls} value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} />
            </Field>
            <Field label="박스당 수량" htmlFor="c-per" error={errors.perBox}>
              <input id="c-per" type="number" inputMode="numeric" min={1} className={`${inputCls} tabular-nums`} value={custom.perBox} onChange={(e) => setCustom({ ...custom, perBox: e.target.value })} />
            </Field>
            <Field label="단위" htmlFor="c-unit">
              <Select
                id="c-unit"
                value={custom.unit}
                onChange={(v) => setCustom({ ...custom, unit: v })}
                options={UNITS.map((u) => ({ value: u, label: u }))}
              />
            </Field>
            <Field label="보관 방법" htmlFor="c-storage">
              <Select
                id="c-storage"
                value={custom.storage}
                onChange={(v) => setCustom({ ...custom, storage: v as StorageType })}
                options={STORAGE_TYPES.map((t) => ({ value: t, label: STORAGE_LABEL[t] }))}
              />
            </Field>
          </div>
        )}
        {errors.item && (
          <p role="alert" className="text-sm text-fx-error">
            {errors.item}
          </p>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3 p-4`}>
        <h2 className={sectionTitle}>2. 수량과 소비기한</h2>
        <Field label={`수량${item ? `(${item.unit})` : ''}`} htmlFor="f-qty" error={errors.quantity} hint={boxes ? `약 ${boxes}박스예요.` : undefined}>
          <input id="f-qty" type="number" inputMode="numeric" min={1} className={inputLg} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
        </Field>
        <Field label="소비기한" htmlFor="f-exp" error={errors.expiry}>
          <input id="f-exp" type="date" className={`${inputCls} min-h-12`} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
        </Field>
        <div role="group" aria-label="소비기한 빠른 선택" className="flex flex-wrap gap-2">
          {[3, 7, 30].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setExpiry(addDays(n))}
              className="min-h-11 rounded-full border border-fx-border px-4 text-sm text-fx-text-muted hover:text-fx-text focus-visible:outline-2 focus-visible:outline-fx-primary"
            >
              오늘부터 {n}일 뒤
            </button>
          ))}
        </div>
      </section>

      <section className={`${card} flex flex-col gap-3 p-4`}>
        <h2 className={sectionTitle}>3. 언제, 어디서 수거할까요?</h2>
        <Field label="수거 장소" htmlFor="f-addr" error={errors.address} hint="물품을 가지러 올 곳의 주소를 입력하세요.">
          <input id="f-addr" autoComplete="street-address" className={`${inputCls} min-h-12`} value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <Chips
          label="수거 날짜"
          value={day}
          onChange={setDay}
          options={[
            { value: 'd0', label: '오늘' },
            { value: 'd1', label: '내일' },
            { value: 'd2', label: '모레' },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="가능 시작" htmlFor="f-from">
            <input id="f-from" type="time" className={`${inputCls} min-h-12`} value={from} onChange={(e) => setFrom(e.target.value)} />
          </Field>
          <Field label="가능 종료" htmlFor="f-to">
            <input id="f-to" type="time" className={`${inputCls} min-h-12`} value={to} onChange={(e) => setTo(e.target.value)} />
          </Field>
        </div>
        {errors.time && (
          <p role="alert" className="text-sm text-fx-error">
            {errors.time}
          </p>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3 p-4`}>
        <h2 className={sectionTitle}>4. 기부자 확인</h2>
        <p className="text-sm text-fx-text-muted">내 정보에서 불러왔어요. 이번 접수에 쓸 이름과 연락처가 맞는지 확인해 주세요. 선택한 기관에서 이 연락처로 안내해요.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="기부자 이름" htmlFor="f-name" error={errors.name}>
            <input id="f-name" autoComplete="name" className={`${inputCls} min-h-12`} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="연락처" htmlFor="f-phone" error={errors.phone}>
            <input id="f-phone" type="tel" inputMode="tel" autoComplete="tel" className={`${inputCls} min-h-12 tabular-nums`} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <Field label="전달할 말 (선택)" htmlFor="f-memo">
          <textarea id="f-memo" rows={2} className={`${inputCls} py-2`} value={memo} onChange={(e) => setMemo(e.target.value)} />
        </Field>
        <p className="text-sm text-fx-text-muted">접수는 기부가 확정된 것이 아니에요. 기관이 내용을 확인한 뒤 받을 수 있는지 안내해요.</p>
      </section>

      <div className="sticky bottom-16 z-10 -mx-4 flex flex-col gap-2 border-t border-fx-border bg-fx-background px-4 py-3">
        {error && (
          <p role="alert" className="text-sm text-fx-error">
            {error}
          </p>
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="text-sm text-fx-error">
            표시된 항목을 확인해 주세요.
          </p>
        )}
        <button type="submit" className={`${btnPrimaryLg} w-full`} disabled={saving}>
          {saving ? '접수 중…' : `${recipient.name}에 기부 접수하기`}
        </button>
      </div>
    </form>
  );
}
