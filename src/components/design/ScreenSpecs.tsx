import { AUTOMATIONS, ROLE_FLOW, SCREENS } from '../../api/schema';
import { Link } from 'react-router-dom';
import { Pill } from '../common/Badge';
import { card } from '../common/ui';

export function ScreenSpecs() {
  return (
    <div className="flex flex-col gap-4">
      <section className={`${card} p-4`}>
        <h2 className="mb-3 text-base font-semibold">업무 흐름</h2>
        <ol className="flex flex-wrap items-center gap-2">
          {ROLE_FLOW.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className="rounded-md border border-fx-border bg-fx-primary-soft px-3 py-2 text-sm">{s}</span>
              {i < ROLE_FLOW.length - 1 && <span aria-hidden="true">→</span>}
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="화면 목록" className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {SCREENS.map((s) => (
          <article key={s.id} className={`${card} flex flex-col gap-2 p-4`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm tabular-nums text-fx-text-muted">{s.id}</span>
              <h3 className="font-semibold">{s.name}</h3>
              <Pill tone="info">{s.audience}</Pill>
            </div>
            <p className="text-sm">{s.purpose}</p>
            <p className="text-sm text-fx-text-muted">
              경로{' '}
              {s.path.includes(':') ? (
                <span className="tabular-nums">#{s.path}</span>
              ) : (
                <Link to={s.path} className="tabular-nums text-fx-info underline">
                  #{s.path}
                </Link>
              )}
            </p>
            {Object.keys(s.crud).length > 0 && (
              <ul className="flex flex-wrap gap-1" aria-label="사용하는 테이블과 CRUD">
                {Object.entries(s.crud).map(([table, ops]) => (
                  <li key={table}>
                    <Pill tone="muted">
                      {table} {ops}
                    </Pill>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </section>

      <section className={`${card} p-4`}>
        <h2 className="mb-1 text-base font-semibold">연결된 플로우와 저장 명령</h2>
        <p className="mb-3 text-sm text-fx-text-muted">조회는 /sql-query, 저장은 /sql-save로 보냅니다. 사용자와 기관은 서버가 로그인 정보로 정합니다.</p>
        <ul className="flex flex-col gap-3">
          {AUTOMATIONS.map((a) => (
            <li key={a.trigger} className="text-sm">
              <p className="font-medium">{a.trigger}</p>
              <p className="tabular-nums text-fx-text-muted">{a.flow}</p>
              <p className="text-fx-text-muted">{a.effect}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
