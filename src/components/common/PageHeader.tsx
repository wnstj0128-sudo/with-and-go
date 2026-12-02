import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { btnGhost } from './ui';

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 ref={ref} tabIndex={-1} className="text-xl font-semibold outline-none md:text-2xl">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-fx-text-muted">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

export function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <button
      type="button"
      className={`${btnGhost} px-3`}
      aria-label="뒤로"
      onClick={() => (location.key === 'default' ? navigate(fallback, { replace: true }) : navigate(-1))}
    >
      <Icon name="arrowLeft" />
    </button>
  );
}
