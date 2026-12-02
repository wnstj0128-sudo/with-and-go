import { useState } from 'react';
import { ErdDiagram } from '../components/design/ErdDiagram';
import { ScreenSpecs } from '../components/design/ScreenSpecs';
import { SqlPanel } from '../components/design/SqlPanel';
import { PageHeader } from '../components/common/PageHeader';

const TABS = [
  { key: 'erd', label: 'ERD' },
  { key: 'screens', label: '화면설계' },
  { key: 'sql', label: 'SQL·CRUD' },
] as const;

export function DesignPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('erd');
  return (
    <>
      <PageHeader title="ERD·화면설계·SQL" />
      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={tab === t.key}
            onClick={() => setTab(t.key)}
            className={`flex min-h-11 flex-1 items-center justify-center rounded-md border text-sm font-medium focus-visible:outline-2 focus-visible:outline-fx-primary sm:flex-none sm:px-6 ${
              tab === t.key ? 'border-fx-primary bg-fx-primary-soft' : 'border-fx-border text-fx-text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'erd' && <ErdDiagram />}
      {tab === 'screens' && <ScreenSpecs />}
      {tab === 'sql' && <SqlPanel />}
    </>
  );
}
