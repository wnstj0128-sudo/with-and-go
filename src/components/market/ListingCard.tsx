import type { MarketListing } from '../../api/types';
import { ExpiryTag, Pill, StorageTag } from '../common/Badge';
import { fmtDate, fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';
import { btnPrimary, card } from '../common/ui';

export function ListingCard({ listing: l, currentOrgId, onClaim }: { listing: MarketListing; currentOrgId: string | null; onClaim: (l: MarketListing) => void }) {
  const isOwnListing = currentOrgId !== null && l.postedByOrgId === currentOrgId;
  return (
    <article className={`${card} market-card`}>
      <header className="market-heading"><span className="market-icon"><Icon name="boxes" /></span><div><h2>{l.itemName}</h2><div className="market-labels">{isOwnListing && <Pill tone="primary">내가 올린 물품</Pill>}{l.status === 'claimed' && <Pill tone="accent">양도 완료</Pill>}{l.status === 'withdrawn' && <Pill tone="muted">내려감</Pill>}{l.allocationId && <span>일부 수량</span>}</div></div></header>
      <div className="market-quantity"><strong>{fmtNum(l.boxes)}<small>박스</small></strong><span>{fmtNum(l.quantity)}{l.unit} · <StorageTag type={l.storageType} /></span></div>
      <dl className="market-facts">
        <div><dt><Icon name="clock" className="size-4" />소비기한</dt><dd><span>{fmtDate(l.expiryDate)}</span><ExpiryTag date={l.expiryDate} /></dd></div>
        <div><dt><Icon name="pin" className="size-4" />수거 장소</dt><dd>{l.pickupAddress}</dd></div>
      </dl>
      <details className="quiet-details"><summary>등록 사유<Icon name="chevronDown" className="size-4" /></summary><p className="text-sm text-fx-text-muted">{l.reason}</p></details>
      {l.status === 'open' && currentOrgId !== null && !isOwnListing && <button type="button" className={`${btnPrimary} w-full`} onClick={() => onClaim(l)}>가져가기</button>}
      {l.status === 'claimed' && <footer className="market-claim"><span className="font-medium">{l.claimedCompany}</span><span>{l.claimedContact}</span>{l.claimedPhone && <PhoneLink phone={l.claimedPhone} />}</footer>}
    </article>
  );
}
