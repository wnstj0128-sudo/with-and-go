import { useState } from 'react';
import { ORG_TYPE_LABEL } from '../../api/types';
import type { ListingClaim, MarketListing, Organization } from '../../api/types';
import { Dialog } from '../common/Dialog';
import { btnGhost, btnPrimary } from '../common/ui';

const KEY = 'nanum.claimOrg';

interface Props {
  listing: MarketListing | null;
  orgs: Organization[];
  onClose: () => void;
  onSubmit: (claim: ListingClaim) => Promise<void>;
}

export function ClaimDialog({ listing, orgs, onClose, onSubmit }: Props) {
  const eligibleOrgs = orgs.filter((o) => o.id !== listing?.postedByOrgId);
  return (
    <Dialog open={listing !== null} onClose={onClose} title="가져가기">
      {listing && <ClaimForm listing={listing} orgs={eligibleOrgs} onClose={onClose} onSubmit={onSubmit} />}
    </Dialog>
  );
}

function ClaimForm({ listing, orgs, onClose, onSubmit }: { listing: MarketListing; orgs: Organization[]; onClose: () => void; onSubmit: Props['onSubmit'] }) {
  const [orgId, setOrgId] = useState(() => {
    const saved = localStorage.getItem(KEY);
    return orgs.some((o) => o.id === saved) ? (saved as string) : '';
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picked = orgs.find((o) => o.id === orgId);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!picked) {
      setError('가져가는 기관을 선택해 주세요.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      localStorage.setItem(KEY, picked.id);
      await onSubmit({ orgId: picked.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : '신청하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
      <p className="text-sm text-fx-text-muted">
        {listing.itemName} {listing.quantity}
        {listing.unit}를 가져갈 기관을 선택하세요. 담당자 연락처는 등록된 정보로 전달돼요.
      </p>
      <div role="radiogroup" aria-label="가져가는 기관" className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {orgs.map((o) => (
          <label
            key={o.id}
            className={`flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border px-3 py-2 focus-within:outline-2 focus-within:outline-fx-primary ${
              orgId === o.id ? 'border-fx-primary bg-fx-primary-soft' : 'border-fx-border'
            }`}
          >
            <input type="radio" name="claim-org" className="sr-only" checked={orgId === o.id} onChange={() => setOrgId(o.id)} />
            <span className="font-medium">{o.name}</span>
            <span className="text-sm text-fx-text-muted">
              {ORG_TYPE_LABEL[o.type]} · {o.contactName} · {o.contactPhone}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnGhost} onClick={onClose}>
          취소
        </button>
        <button type="submit" className={btnPrimary} disabled={saving}>
          {saving ? '신청 중…' : '가져가기'}
        </button>
      </div>
    </form>
  );
}
