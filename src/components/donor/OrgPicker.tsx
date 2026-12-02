import { ORG_TYPE_LABEL } from '../../api/types';
import type { OrgType } from '../../api/types';
import type { RecipientOrg } from '../../api/donor';
import { Icon } from '../common/Icon';
import { EmptyState, ErrorState, Skeleton } from '../common/states';
import { inputCls } from '../common/ui';

interface Props {
  /** 검색어로 걸러진 기관 */
  orgs: RecipientOrg[] | null;
  /** 걸러지기 전 전체 기관 수. 0이면 등록된 기관이 없다는 뜻이다. */
  totalCount?: number;
  selectedId?: string | null;
  loading: boolean;
  error: string | null;
  q: string;
  onQ: (q: string) => void;
  onRetry: () => void;
  onPick: (id: string) => void;
}

const typeLabel = (t: string) => ORG_TYPE_LABEL[t as OrgType] ?? '';

export function OrgPicker({ orgs, totalCount, selectedId, loading, error, q, onQ, onRetry, onPick }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-fx-text-muted" />
        <input
          type="search"
          aria-label="기관명·지역 검색"
          placeholder="기관명·지역 검색"
          className={`${inputCls} min-h-12 pl-10`}
          value={q}
          onChange={(e) => onQ(e.target.value)}
        />
      </div>
      {error && <ErrorState message={`목록을 불러오지 못했어요. ${error}`} onRetry={onRetry} />}
      {loading && !orgs && <Skeleton rows={3} />}
      {orgs && orgs.length === 0 && totalCount === 0 && (
        <EmptyState title="지금 기부를 받는 기관이 없어요" hint="기부를 받을 수 있는 기관이 등록되면 여기에 표시돼요." />
      )}
      {orgs && orgs.length === 0 && totalCount !== 0 && (
        <EmptyState title="일치하는 기관이 없어요" hint="기관명이나 지역을 바꿔 검색해 보세요." />
      )}
      {orgs && orgs.length > 0 && (
        <ul className="grid grid-cols-1 gap-2">
          {orgs.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                onClick={() => onPick(o.id)}
                aria-current={o.id === selectedId ? 'true' : undefined}
                className={`flex min-h-16 w-full items-center gap-3 rounded-xl border bg-fx-surface px-4 py-3 text-left transition-colors hover:border-fx-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fx-primary ${
                  o.id === selectedId ? 'border-fx-primary' : 'border-fx-border'
                }`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{o.name}</span>
                  <span className="block truncate text-sm text-fx-text-muted">{[typeLabel(o.type), o.address].filter(Boolean).join(' · ')}</span>
                </span>
                <Icon name="chevronRight" className="size-5 shrink-0 text-fx-text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
