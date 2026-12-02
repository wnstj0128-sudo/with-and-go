import { useEffect, useRef, useState } from 'react';
import { TABLES } from '../../api/schema';
import type { Column, Table } from '../../api/schema';
import { card } from '../common/ui';

const W = 240;
const GAP = 100;
const HEAD = 44;
const ROW = 18;
const PADX = 64;
const TOP = 40;
const VGAP = 28;

const GROUPS: { title: string; tables: string[] }[] = [
  { title: '기준 정보', tables: ['organization', 'product', 'app_user', 'recipient_program', 'partner_intake'] },
  { title: '창고·재고', tables: ['warehouse', 'storage_zone', 'inventory_lot', 'stock_adjustment'] },
  { title: '기부·배정', tables: ['donation', 'donation_allocation', 'market_listing'] },
  { title: '운송·전달', tables: ['vehicle', 'shipment', 'shipment_event', 'distribution'] },
  { title: '저장 기록', tables: ['command_receipt'] },
];

const BY_NAME: Record<string, Table> = Object.fromEntries(TABLES.map((t) => [t.name, t]));

// 배치 목록에 없는 새 테이블은 마지막 열 아래에 붙인다.
const PLACED = new Set(GROUPS.flatMap((g) => g.tables));
const LEFTOVER = TABLES.filter((t) => !PLACED.has(t.name)).map((t) => t.name);
const COLUMNS = GROUPS.map((g, i) => ({
  title: g.title,
  tables: (i === GROUPS.length - 1 ? [...g.tables, ...LEFTOVER] : g.tables).filter((n) => BY_NAME[n]),
}));

interface Pos {
  x: number;
  y: number;
  h: number;
  col: number;
}

const tableHeight = (t: Table) => HEAD + (t.columns.length + (t.uniques?.length ?? 0)) * ROW + 10;

function buildLayout() {
  const pos: Record<string, Pos> = {};
  let maxH = 0;
  COLUMNS.forEach((g, ci) => {
    let y = TOP;
    g.tables.forEach((n) => {
      const h = tableHeight(BY_NAME[n]);
      pos[n] = { x: PADX + ci * (W + GAP), y, h, col: ci };
      y += h + VGAP;
    });
    maxH = Math.max(maxH, y);
  });
  return { pos, width: PADX * 2 + COLUMNS.length * W + (COLUMNS.length - 1) * GAP, height: maxH };
}

const LAYOUT = buildLayout();

const RELS = TABLES.flatMap((t) =>
  t.columns
    .filter((c) => c.ref)
    .map((c) => {
      const [to, toCol] = c.ref!.split('.');
      return { from: t.name, fromCol: c.name, to, toCol };
    }),
);

function anchorY(table: string, colName: string): number {
  const t = BY_NAME[table];
  const idx = t.columns.findIndex((c) => c.name === colName);
  return LAYOUT.pos[table].y + HEAD + idx * ROW + ROW / 2;
}

function relPath(r: (typeof RELS)[number]): string {
  const a = LAYOUT.pos[r.from];
  const b = LAYOUT.pos[r.to];
  const y1 = anchorY(r.from, r.fromCol);
  const y2 = anchorY(r.to, r.toCol);
  if (a.col === b.col) {
    const x = a.x + W;
    return `M ${x} ${y1} C ${x + 60} ${y1}, ${x + 60} ${y2}, ${x} ${y2}`;
  }
  const dir = a.col < b.col ? 1 : -1;
  const x1 = dir === 1 ? a.x + W : a.x;
  const x2 = dir === 1 ? b.x : b.x + W;
  return `M ${x1} ${y1} C ${x1 + dir * 60} ${y1}, ${x2 - dir * 60} ${y2}, ${x2} ${y2}`;
}

const shorten = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const marker = (c: Column) => (c.pk ? 'PK' : c.ref ? 'FK' : c.unique ? 'UQ' : '');

function constraints(c: Column): string {
  const parts: string[] = [];
  if (c.pk) parts.push('PK');
  if (c.ref) parts.push(`FK → ${c.ref}`);
  if (c.unique) parts.push('UNIQUE');
  if (c.nullable && !c.pk) parts.push('비어 있을 수 있음');
  if (c.type === 'enum' && c.values) parts.push(c.values.join(' · '));
  if (c.default !== undefined) parts.push(`기본 ${c.default}`);
  return parts.join(', ');
}

export function ErdDiagram() {
  const [sel, setSel] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const related = (r: (typeof RELS)[number]) => sel !== null && (r.from === sel || r.to === sel);
  const selected = sel ? BY_NAME[sel] : null;

  useEffect(() => {
    if (sel) detailRef.current?.scrollIntoView({ block: 'nearest' });
  }, [sel]);

  return (
    <div className="flex flex-col gap-4">
      <div className={`${card} p-2`}>
        <div className="overflow-x-auto">
          <svg width={LAYOUT.width} height={LAYOUT.height} role="group" aria-label="ERD 다이어그램">
            {COLUMNS.map((g, ci) => (
              <text key={g.title} x={PADX + ci * (W + GAP)} y={22} className="fill-fx-text-muted text-xs font-semibold">
                {g.title}
              </text>
            ))}
            {RELS.map((r) => (
              <path
                key={`${r.from}.${r.fromCol}`}
                d={relPath(r)}
                fill="none"
                strokeWidth={related(r) ? 2 : 1}
                opacity={sel === null ? 0.5 : related(r) ? 1 : 0.12}
                className={related(r) ? 'stroke-fx-primary' : 'stroke-fx-text-muted'}
              />
            ))}
            {TABLES.map((t) => {
              const p = LAYOUT.pos[t.name];
              if (!p) return null;
              const on = sel === t.name;
              const uqs = t.uniques ?? [];
              return (
                <g
                  key={t.name}
                  transform={`translate(${p.x} ${p.y})`}
                  role="button"
                  tabIndex={0}
                  aria-pressed={on}
                  aria-label={`${t.label} ${t.name} 테이블`}
                  onClick={() => setSel(on ? null : t.name)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSel(on ? null : t.name);
                    }
                  }}
                  className="cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-fx-primary"
                >
                  <rect width={W} height={p.h} rx={6} strokeWidth={on ? 2 : 1} className={`fill-fx-surface ${on ? 'stroke-fx-primary' : 'stroke-fx-border'}`} />
                  <rect width={W} height={HEAD} rx={6} className="fill-fx-primary-soft" />
                  <text x={10} y={19} className="fill-fx-text text-xs font-semibold">
                    {t.name}
                  </text>
                  <text x={10} y={35} className="fill-fx-text-muted text-xs">
                    {shorten(t.label, 17)}
                  </text>
                  {t.columns.map((c, i) => (
                    <g key={c.name} transform={`translate(0 ${HEAD + 4 + i * ROW})`}>
                      <text x={10} y={13} className={`text-xs font-semibold ${c.pk ? 'fill-fx-warning' : c.ref ? 'fill-fx-info' : 'fill-fx-text-muted'}`}>
                        {marker(c)}
                      </text>
                      <text x={34} y={13} className="fill-fx-text text-xs">
                        {c.name}
                      </text>
                      <text x={W - 10} y={13} textAnchor="end" className="fill-fx-text-muted text-xs">
                        {c.type}
                        {c.nullable ? '?' : ''}
                      </text>
                    </g>
                  ))}
                  {uqs.map((u, i) => (
                    <g key={u.join(',')} transform={`translate(0 ${HEAD + 4 + (t.columns.length + i) * ROW})`}>
                      <text x={10} y={13} className="fill-fx-text-muted text-xs font-semibold">
                        UQ
                      </text>
                      <text x={34} y={13} className="fill-fx-text-muted text-xs">
                        ({u.join(', ')})
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </svg>
        </div>
        <p className="px-2 pb-1 pt-2 text-xs text-fx-text-muted">PK 기본키 · FK 외래키 · UQ 고유값 · ? 비어 있을 수 있음 · 테이블을 누르면 연결 관계와 컬럼이 나와요</p>
      </div>

      {selected && (
        <section ref={detailRef} className={`${card} p-4`}>
          <h2 className="text-base font-semibold">
            {selected.name} <span className="font-normal text-fx-text-muted">{selected.label}</span>
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="text-fx-text-muted">
                  <th scope="col" className="py-1.5 pr-4 font-medium">컬럼</th>
                  <th scope="col" className="py-1.5 pr-4 font-medium">설명</th>
                  <th scope="col" className="py-1.5 pr-4 font-medium">타입</th>
                  <th scope="col" className="py-1.5 font-medium">제약</th>
                </tr>
              </thead>
              <tbody>
                {selected.columns.map((c) => (
                  <tr key={c.name} className="border-t border-fx-border align-top">
                    <td className="whitespace-nowrap py-1.5 pr-4 font-medium">{c.name}</td>
                    <td className="py-1.5 pr-4">{c.label}</td>
                    <td className="whitespace-nowrap py-1.5 pr-4 text-fx-text-muted">{c.type}</td>
                    <td className="py-1.5 text-fx-text-muted">{constraints(c)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selected.uniques && selected.uniques.length > 0 && (
            <p className="mt-3 text-sm text-fx-text-muted">고유 조합: {selected.uniques.map((u) => `(${u.join(', ')})`).join(' · ')}</p>
          )}
        </section>
      )}

      <section className={`${card} p-4`}>
        <h2 className="mb-2 text-base font-semibold">관계 (FK → PK)</h2>
        <ul className="grid grid-cols-1 gap-1 text-sm md:grid-cols-2">
          {RELS.map((r) => (
            <li key={`${r.from}.${r.fromCol}`} className={`tabular-nums ${sel && !related(r) ? 'text-fx-text-muted' : ''}`}>
              {r.from}.{r.fromCol} <span aria-hidden="true">→</span> <span className="sr-only">참조</span> {r.to}.{r.toCol}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
