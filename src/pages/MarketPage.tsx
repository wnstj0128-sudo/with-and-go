import { useState } from 'react';
import { claimListing, listListings } from '../api/market';
import { claimOrganizations } from '../api/organizations';
import { fetchReferences } from '../api/staffFlows';
import { STORAGE_LABEL, STORAGE_TYPES } from '../api/types';
import type { ListingClaim, MarketListing, StorageType } from '../api/types';
import { Chips } from '../components/common/Chips';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { useResource } from '../components/common/useResource';
import { useOnDataChanged } from '../components/common/donationSignal';
import { ClaimDialog } from '../components/market/ClaimDialog';
import { ListingCard } from '../components/market/ListingCard';

const STORAGE_OPTIONS: { value: 'all' | StorageType; label: string }[] = [
  { value: 'all', label: '모든 보관' },
  ...STORAGE_TYPES.map((t) => ({ value: t, label: STORAGE_LABEL[t] })),
];

export function MarketPage() {
  const [status, setStatus] = useState<'open' | 'claimed'>('open');
  const [storage, setStorage] = useState<'all' | StorageType>('all');
  const [target, setTarget] = useState<MarketListing | null>(null);
  const [notice, setNotice] = useState('');
  const { data, error, loading, reload, refresh } = useResource(
    () => listListings({ status, storageType: storage === 'all' ? undefined : storage }),
    [status, storage],
  );
  useOnDataChanged(() => { if (!loading) void refresh(); });
  const refs = useResource(() => fetchReferences(), []);

  // 가져간 뒤의 배정 완료·접수 상태 변경은 서버가 처리한다. 저장이 끝나면 목록만 다시 읽는다.
  async function claim(c: ListingClaim) {
    if (!target) return;
    await claimListing(target, c);
    setNotice(`${target.itemName} 양도를 접수했어요.`);
    setTarget(null);
    reload();
  }

  return (
    <>
      <PageHeader title="장터" />
      <div className="mb-3 flex flex-col gap-2">
        <Chips
          label="게시 상태"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'open', label: '가져갈 수 있는 기부' },
            { value: 'claimed', label: '양도 완료' },
          ]}
        />
        <Chips label="보관 유형" value={storage} onChange={setStorage} options={STORAGE_OPTIONS} />
      </div>

      <p aria-live="polite" className="mb-3 min-h-5 text-sm text-fx-success">
        {notice}
      </p>

      {error && <ErrorState message={`장터를 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={3} />}
      {data && data.length === 0 && (
        <EmptyState
          title={status === 'open' ? '지금 올라온 기부가 없어요' : '양도 완료된 기부가 없어요'}
          hint={status === 'open' ? '기부 기관이 직접 받기 어려운 물량을 장터에 올리면 여기에 나타나요.' : undefined}
        />
      )}
      {data && data.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((l) => (
            <ListingCard key={l.id} listing={l} currentOrgId={refs.data?.currentOrg.id ?? null} onClaim={setTarget} />
          ))}
        </div>
      )}

      {refs.error && <ErrorState message={`기관 정보를 불러오지 못했어요. ${refs.error}`} onRetry={refs.reload} />}
      <ClaimDialog listing={target} orgs={refs.data ? claimOrganizations(refs.data) : []} onClose={() => setTarget(null)} onSubmit={claim} />
    </>
  );
}
