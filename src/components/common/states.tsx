import type { ReactNode } from 'react';
import { btnGhost, card } from './ui';

export function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-lg bg-fx-border" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={`${card} flex flex-col items-start gap-3 p-4`}>
      <p className="font-medium">{message}</p>
      {onRetry && (
        <button type="button" className={btnGhost} onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className={`${card} flex flex-col items-start gap-2 p-6`}>
      <p className="font-medium">{title}</p>
      {hint && <p className="text-sm text-fx-text-muted">{hint}</p>}
      {children}
    </div>
  );
}
