import type { ReactNode } from 'react';

export const card = 'surface-panel rounded-2xl bg-fx-surface';
export const cardLink = `${card} block transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fx-primary`;

const btnBase =
  'ui-button inline-flex items-center justify-center gap-2 rounded-lg font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fx-primary disabled:cursor-not-allowed disabled:opacity-50';
const sm = 'min-h-11 px-4 text-sm';
const lg = 'min-h-14 px-5 text-base';

export const btnPrimary = `${btnBase} ${sm} bg-fx-primary text-fx-on-primary hover:brightness-110`;
export const btnPrimaryLg = `${btnBase} ${lg} bg-fx-primary text-fx-on-primary hover:brightness-110`;
export const btnGhost = `${btnBase} ${sm} border border-fx-border text-fx-text hover:bg-fx-primary-soft`;
export const btnGhostLg = `${btnBase} ${lg} border border-fx-border text-fx-text hover:bg-fx-primary-soft`;
export const btnDanger = `${btnBase} ${sm} border border-fx-error text-fx-error hover:bg-fx-secondary-soft`;

const inputBase =
  'w-full rounded-lg border border-fx-border bg-fx-background text-fx-text placeholder:text-fx-text-muted focus-visible:outline-2 focus-visible:outline-fx-primary';
export const inputCls = `${inputBase} min-h-11 px-3 text-sm`;
export const inputLg = `${inputBase} min-h-14 px-4 text-lg tabular-nums`;

export const sectionTitle = 'text-lg font-bold';

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-fx-text-muted">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-fx-error">
          {error}
        </p>
      )}
    </div>
  );
}
