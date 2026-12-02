import type { ReactNode } from 'react';
import type { StorageType } from '../../api/types';
import { StorageTag } from '../common/Badge';
import { Icon } from '../common/Icon';
import type { IconName } from '../common/Icon';
import { card } from '../common/ui';

const TONE = {
  store: { icon: 'warehouse' as IconName, label: '입고' },
  ship: { icon: 'truck' as IconName, label: '운송' },
  give: { icon: 'heart' as IconName, label: '전달' },
};

export function TaskFrame({
  tone,
  storage,
  onSubmit,
  children,
}: {
  tone: 'store' | 'ship' | 'give';
  storage: StorageType;
  onSubmit: (e: React.FormEvent) => void;
  children: ReactNode;
}) {
  const t = TONE[tone];
  return (
    <form onSubmit={onSubmit} noValidate className={`${card} overflow-hidden`}>
      <div className="flex items-center gap-2 border-b border-fx-border px-4 py-3">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Icon name={t.icon} className="size-5" />
          {t.label}
        </span>
        <StorageTag type={storage} />
      </div>
      <div className="flex flex-col gap-3 p-4">{children}</div>
    </form>
  );
}
