import { claimOrganizations } from './organizations';
import { command, queryStaff } from './staffFlows';
import { listingList, marketListing } from './staffDto';
import type { Row } from './flows';
import type { ListingClaim, MarketListing, StorageType } from './types';

export async function listListings(filter: { status?: MarketListing['status']; storageType?: StorageType } = {}): Promise<MarketListing[]> {
  const payload: Row = {};
  if (filter.status) payload.status = filter.status;
  if (filter.storageType) payload.storageType = filter.storageType;
  const rows = await queryStaff('market', payload, listingList);
  return [...rows].sort((a, b) => Date.parse(b.postedAt) - Date.parse(a.postedAt));
}

// 가져가는 업체는 실제 수혜 기관 중에서 고른다. 우리 기관이 올린 게시물은 다른 기관을 대신 골라도 가져갈 수 없다.
// 가져간 뒤의 배정 완료·접수 상태 변경은 서버가 함께 처리한다.
export async function claimListing(listing: MarketListing, claim: ListingClaim): Promise<MarketListing> {
  return command('market_claim', { listingId: listing.id, orgId: claim.orgId }, marketListing, (refs) => {
    if (listing.postedByOrgId === refs.currentOrg.id) throw new Error('우리 기관이 올린 물품은 가져갈 수 없어요.');
    if (claim.orgId === listing.postedByOrgId) throw new Error('게시한 기관은 자신의 물품을 가져갈 수 없어요.');
    if (listing.status !== 'open') throw new Error('이미 다른 업체가 가져갔거나 내려간 게시물이에요.');
    if (!claimOrganizations(refs).some((o) => o.id === claim.orgId)) throw new Error('가져갈 수 있는 기관을 다시 선택해 주세요.');
  });
}
