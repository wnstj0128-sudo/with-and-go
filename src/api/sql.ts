import { TABLES } from './schema';
import type { Column, Table } from './schema';

const SQL_TYPE: Record<string, string> = {
  uuid: 'uuid',
  text: 'text',
  int: 'integer',
  bool: 'boolean',
  date: 'date',
  timestamptz: 'timestamptz',
  enum: 'text',
  json: 'jsonb',
};

function columnSql(c: Column): string {
  const parts = [c.name, SQL_TYPE[c.type]];
  if (c.pk) parts.push('PRIMARY KEY');
  else if (!c.nullable) parts.push('NOT NULL');
  if (c.pk && c.type === 'uuid') parts.push('DEFAULT gen_random_uuid()');
  if (c.default !== undefined) parts.push(`DEFAULT ${c.default}`);
  if (c.unique) parts.push('UNIQUE');
  if (c.ref) {
    const [rt, rc] = c.ref.split('.');
    parts.push(`REFERENCES ${rt}(${rc})`);
  }
  if (c.type === 'enum' && c.values) {
    parts.push(`CHECK (${c.name} IN (${c.values.map((v) => `'${v}'`).join(', ')}))`);
  }
  return parts.join(' ');
}

export function createTableSql(t: Table): string {
  const lines = t.columns.map((c) => ({ sql: columnSql(c), comment: c.label }));
  const extra = (t.uniques ?? []).map((u) => ({ sql: `UNIQUE (${u.join(', ')})`, comment: '' }));
  const all = [...lines, ...extra];
  const body = all
    .map((l, i) => `  ${l.sql}${i < all.length - 1 ? ',' : ''}${l.comment ? `  -- ${l.comment}` : ''}`)
    .join('\n');
  return `-- ${t.label}\nCREATE TABLE ${t.name} (\n${body}\n);`;
}

export function indexSql(t: Table): string {
  return t.columns
    .filter((c) => c.ref)
    .map((c) => `CREATE INDEX idx_${t.name}_${c.name} ON ${t.name} (${c.name});`)
    .join('\n');
}

export interface SqlSection {
  title: string;
  endpoint: string;
  sql: string;
}

export function crudSections(t: Table): SqlSection[] {
  const pkCol = t.columns.find((c) => c.pk)!;
  const route = `/${t.name.replace(/_/g, '-')}`;
  const insertCols = t.columns.filter((c) => !c.pk && c.default === undefined);
  const updateCols = t.columns.filter((c) => !c.pk && c.name !== 'created_at' && c.name !== 'updated_at');
  const hasUpdatedAt = t.columns.some((c) => c.name === 'updated_at');
  const sortCol = ['created_at', 'updated_at', 'posted_at', 'occurred_at'].find((n) => t.columns.some((c) => c.name === n)) ?? pkCol.name;

  const sections: SqlSection[] = [
    {
      title: 'Create',
      endpoint: `POST ${route}`,
      sql: `INSERT INTO ${t.name} (${insertCols.map((c) => c.name).join(', ')})\nVALUES (${insertCols.map((_, i) => `$${i + 1}`).join(', ')})\nRETURNING ${pkCol.name};`,
    },
    {
      title: 'Read (단건)',
      endpoint: `GET ${route}/:id`,
      sql: `SELECT * FROM ${t.name}\nWHERE ${pkCol.name} = $1;`,
    },
    {
      title: 'Read (목록)',
      endpoint: `GET ${route}?limit=&offset=`,
      sql: `SELECT * FROM ${t.name}\nORDER BY ${sortCol} DESC\nLIMIT $1 OFFSET $2;`,
    },
    {
      title: 'Update',
      endpoint: `PATCH ${route}/:id`,
      sql: `UPDATE ${t.name}\nSET ${updateCols.map((c, i) => `${c.name} = $${i + 2}`).concat(hasUpdatedAt ? ['updated_at = now()'] : []).join(',\n    ')}\nWHERE ${pkCol.name} = $1\nRETURNING *;`,
    },
    {
      title: 'Delete',
      endpoint: `DELETE ${route}/:id`,
      sql: `DELETE FROM ${t.name}\nWHERE ${pkCol.name} = $1;`,
    },
  ];

  for (const c of t.columns.filter((x) => x.ref)) {
    sections.push({
      title: `Read (${c.name} 기준)`,
      endpoint: `GET ${route}?${c.name}=`,
      sql: `SELECT * FROM ${t.name}\nWHERE ${c.name} = $1\nORDER BY ${sortCol} DESC;`,
    });
  }
  return sections;
}

export function fullScript(): string {
  const ddl = TABLES.map(createTableSql).join('\n\n');
  const idx = TABLES.map(indexSql).filter(Boolean).join('\n');
  return `-- 나눔허브 데이터베이스 스키마 (PostgreSQL)\n\n${ddl}\n\n-- 외래키 인덱스\n${idx}\n`;
}
