import { useSearchParams } from 'react-router-dom';
import { listDonations } from '../api/donations';
import { STORAGE_LABEL, STORAGE_TYPES } from '../api/types';
import type { Donation, DonationStatus, StorageType } from '../api/types';
import { listInventory } from '../api/warehouses';
import { Chips } from '../components/common/Chips';
import { daysLeft } from '../components/common/format';
import { PageHeader } from '../components/common/PageHeader';
import { Select } from '../components/common/Select';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { useResource } from '../components/common/useResource';
import { tierOf } from '../components/items/expiry';
import type { Tier } from '../components/items/expiry';
import { ItemRow } from '../components/items/ItemRow';
import { inventoryQuantityForDonation, isGone } from '../components/items/stock';
import { useOnDataChanged } from '../components/common/donationSignal';

type Urgency = 'all' | Tier;
type SortKey = 'expiry' | 'boxes' | 'name';

// 재고로 관리 중인 물품: 이미 끝났거나 반려·양도된 건은 뺀다.
const ACTIVE: DonationStatus[] = ['received', 'accepted', 'in_progress', 'stored', 'market'];

const SORTS: { value: SortKey; label: string }[] = [
  { value: 'expiry', label: '소비기한 임박순' },
  { value: 'boxes', label: '박스 많은순' },
  { value: 'name', label: '품목명순' },
];

const STORAGE_OPTIONS: { value: 'all' | StorageType; label: string }[] = [
  { value: 'all', label: '모든 보관' },
  ...STORAGE_TYPES.map((t) => ({ value: t, label: STORAGE_LABEL[t] })),
];

const COMPARE: Record<SortKey, (a: Donation, b: Donation) => number> = {
  expiry: (a, b) => a.expiryDate.localeCompare(b.expiryDate) || a.code.localeCompare(b.code),
  boxes: (a, b) => b.boxes - a.boxes || a.expiryDate.localeCompare(b.expiryDate),
  name: (a, b) => a.itemName.localeCompare(b.itemName, 'ko'),
};

export function ItemListPage() {
  // 필터와 정렬은 주소에 담아 상세 화면에서 돌아와도 유지한다.
  const [params, setParams] = useSearchParams();
  const rawU = params.get('u');
  const urgency: Urgency = rawU === 'urgent' || rawU === 'soon' || rawU === 'ok' ? rawU : 'all';
  const rawT = params.get('t') as StorageType | null;
  const storage: 'all' | StorageType = rawT && STORAGE_TYPES.includes(rawT) ? rawT : 'all';
  const rawO = params.get('o');
  const sort: SortKey = rawO === 'boxes' || rawO === 'name' ? rawO : 'expiry';

  const setParam = (key: string, value: string, fallback: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === fallback) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const { data, error, loading, reload, refresh } = useResource(async () => {
    const [list, lots] = await Promise.all([
      listDonations({ status: ACTIVE, storageType: storage === 'all' ? undefined : storage }),
      listInventory({ includeEmpty: true }),
    ]);
    return { list, lots };
  }, [storage]);
  useOnDataChanged(() => { if (!loading) void refresh(); });

  const stock = (data?.list ?? []).filter((d) => !isGone(d));
  const counts = { urgent: 0, soon: 0, ok: 0 };
  for (const d of stock) counts[tierOf(d.expiryDate)] += 1;
  const expired = stock.filter((d) => daysLeft(d.expiryDate) < 0).length;
  const shown = stock.filter((d) => urgency === 'all' || tierOf(d.expiryDate) === urgency).sort(COMPARE[sort]);

  return (
    <>
      <PageHeader title="물품 목록" />

      {data && counts.urgent > 0 && urgency !== 'urgent' && (
        <div role="status" className="urgent-banner mb-4">
          <p>
            <strong>긴급 {counts.urgent}건</strong>소비기한이 3일 이내예요
            {expired > 0 && ` (기한 지난 물품 ${expired}건 포함)`}
          </p>
          <button type="button" className="urgent-banner-action" onClick={() => setParam('u', 'urgent', 'all')}>
            긴급만 보기
          </button>
        </div>
      )}

      <div className="mb-4 flex flex-col gap-3">
        <Chips
          label="소비기한"
          value={urgency}
          onChange={(v) => setParam('u', v, 'all')}
          options={[
            { value: 'all', label: '전체', count: stock.length },
            { value: 'urgent', label: '긴급 3일 이내', count: counts.urgent, tone: counts.urgent > 0 ? 'error' : undefined },
            { value: 'soon', label: '주의 7일 이내', count: counts.soon, tone: counts.soon > 0 ? 'warning' : undefined },
            { value: 'ok', label: '여유', count: counts.ok },
          ]}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Chips label="보관 유형" value={storage} onChange={(v) => setParam('t', v, 'all')} options={STORAGE_OPTIONS} />
          <div className="flex items-center gap-2 text-sm sm:shrink-0">
            <span className="text-fx-text-muted">정렬</span>
            <span className="w-44">
              <Select ariaLabel="정렬" value={sort} onChange={(v) => setParam('o', v, 'expiry')} options={SORTS} />
            </span>
          </div>
        </div>
      </div>

      <p aria-live="polite" className="mb-2 text-sm text-fx-text-muted">
        {data ? `${shown.length}건` : ''}
      </p>

      {error && <ErrorState message={`물품 목록을 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={4} />}
      {data && shown.length === 0 && <EmptyState title="조건에 맞는 물품이 없어요" hint="소비기한이나 보관 유형 필터를 바꿔 보세요." />}
      {data && shown.length > 0 && (
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {shown.map((d) => (
            <ItemRow key={d.id} donation={d} stock={inventoryQuantityForDonation(d, data.lots)} />
          ))}
        </div>
      )}
    </>
  );
}
