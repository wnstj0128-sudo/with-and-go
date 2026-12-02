import { Icon } from './Icon';
import { card } from './ui';

export function CurrentOrgChip({ name, error }: { name?: string; error?: string | null }) {
  return (
    <div className={`${card} flex min-w-0 items-center gap-3 px-3 py-2.5`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-fx-primary text-fx-on-primary">
        <Icon name="building" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-bold text-fx-text-muted">현재 기관</p>
        <p className="truncate text-sm font-medium">{name ?? (error ? '기관 정보를 불러오지 못했어요' : '불러오는 중…')}</p>
      </div>
    </div>
  );
}
