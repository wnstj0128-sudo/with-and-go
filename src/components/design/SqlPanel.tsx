import { useState } from 'react';
import { TABLES } from '../../api/schema';
import { createTableSql, crudSections, fullScript, indexSql } from '../../api/sql';
import { writeClipboard } from '../../lib/flextudio-bridge';
import { Select } from '../common/Select';
import { btnGhost, card, Field } from '../common/ui';

function CodeBlock({ title, endpoint, sql, onCopy }: { title: string; endpoint?: string; sql: string; onCopy: (sql: string) => void }) {
  return (
    <section className={`${card} p-4`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-semibold">{title}</h3>
          {endpoint && <p className="text-xs tabular-nums text-fx-text-muted">{endpoint}</p>}
        </div>
        <button type="button" className={btnGhost} onClick={() => onCopy(sql)}>
          복사
        </button>
      </div>
      <pre className="overflow-x-auto rounded-md bg-fx-background p-3 text-xs leading-relaxed">
        <code>{sql}</code>
      </pre>
    </section>
  );
}

export function SqlPanel() {
  const [name, setName] = useState('all');
  const [msg, setMsg] = useState('');
  const table = TABLES.find((t) => t.name === name);

  const copy = (sql: string) => {
    writeClipboard(sql)
      .then(() => setMsg('복사했어요.'))
      .catch(() => setMsg('복사하지 못했어요. 직접 선택해서 복사해 주세요.'));
  };

  const download = () => {
    const blob = new Blob([fullScript()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'withgo-schema.sql';
    a.click();
    URL.revokeObjectURL(url);
    setMsg('schema.sql을 내려받았어요.');
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <Field label="테이블" htmlFor="sql-table">
            <Select
              id="sql-table"
              value={name}
              onChange={setName}
              options={[{ value: 'all', label: '전체 스키마' }, ...TABLES.map((t) => ({ value: t.name, label: `${t.name} · ${t.label}` }))]}
            />
          </Field>
        </div>
        <button type="button" className={btnGhost} onClick={download}>
          schema.sql 받기
        </button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-fx-text-muted">
        {msg}
      </p>

      {!table && <CodeBlock title="전체 스키마 (PostgreSQL)" sql={fullScript()} onCopy={copy} />}
      {table && (
        <>
          <CodeBlock title="테이블 생성" sql={`${createTableSql(table)}${indexSql(table) ? `\n\n${indexSql(table)}` : ''}`} onCopy={copy} />
          {crudSections(table).map((s) => (
            <CodeBlock key={s.title} title={s.title} endpoint={s.endpoint} sql={s.sql} onCopy={copy} />
          ))}
        </>
      )}
    </div>
  );
}
