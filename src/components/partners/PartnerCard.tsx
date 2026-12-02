import { ORG_TYPE_LABEL, STORAGE_LABEL, STORAGE_TYPES } from '../../api/types';
import type { Partner } from '../../api/types';
import { fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';
import { card } from '../common/ui';

export function PartnerCard({ partner: p }: { partner: Partner }) {
  return (
    <article className={`${card} flex min-w-0 flex-col gap-4 p-5`}>
      <header className="min-w-0">
        <h3 className="break-words font-semibold">{p.org.name}</h3>
        <p className="mt-1 text-sm text-fx-text-muted">{[ORG_TYPE_LABEL[p.org.type], ...p.groups].join(' · ')}</p>
      </header>
      <dl className="grid grid-cols-3 gap-3 border-y border-fx-border py-3" aria-label="주간 수용 지침">
        {STORAGE_TYPES.map((t) => {
          const n = p.weeklyBoxes[t];
          return (
            <div key={t}>
              <dt className="text-xs text-fx-text-muted">{STORAGE_LABEL[t]}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">
                {n === null ? (
                  <span className="text-sm font-normal text-fx-text-muted">미확인</span>
                ) : (
                  <>
                    {fmtNum(n)}
                    <span className="ml-0.5 text-xs font-normal text-fx-text-muted">박스</span>
                  </>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
        <span className="font-medium">{p.org.contactName}</span>
        <PhoneLink phone={p.org.contactPhone} />
      </div>
      <p className="flex items-start gap-2 text-xs text-fx-text-muted">
        <Icon name="pin" className="mt-0.5 size-4 shrink-0" />
        <span className="break-words">{p.org.address}</span>
      </p>
    </article>
  );
}
