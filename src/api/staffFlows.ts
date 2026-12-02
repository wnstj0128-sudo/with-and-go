import { callFlow, contractError, FlowError, httpError, isObj, unwrapEnd } from './flows';
import type { Row } from './flows';
import { notifyDataChanged } from './changeSignal';
import { references } from './staffDto';
import type { P, References } from './staffDto';

export type { References } from './staffDto';

// 실무자 화면의 읽기·쓰기는 두 플로우로 나간다.
//   /sql-query  {action, payload}  → END 노드 값 {ok:true, data}   실패는 HTTP 오류 응답(또는 {ok:false, error:{code, message, status}})
//   /sql-save   {action, payload}  → 같은 형식. payload에는 requestId(UUID)가 반드시 들어간다.
// 응답은 'END 노드 id → 값' 맵이므로 ok가 들어 있는 노드 하나를 꺼내 읽는다.
// 서버가 로그인 정보로 사용자와 기관을 정한다. actorId·userId·by·role·operatorOrgId는 보내지 않는다.

export type QueryAction = 'references' | 'donations' | 'shipments' | 'market' | 'adjustments' | 'inventory';
export type CommandAction =
  | 'donation_create'
  | 'allocation_confirm'
  | 'market_publish'
  | 'market_withdraw'
  | 'market_claim'
  | 'stock_receive'
  | 'shipment_advance'
  | 'distribution_record'
  | 'stock_adjust';

const PATH = { query: '/sql-query', command: '/sql-save' } as const;

async function send(kind: keyof typeof PATH, action: string, payload: Row): Promise<unknown> {
  const path = PATH[kind];
  const raw = await callFlow(path, { action, payload });
  const body = unwrapEnd(raw, path, 'ok/data', (n) => typeof n.ok === 'boolean');
  if (body.ok === false) {
    const e = isObj(body.error) ? body.error : {};
    const status = typeof e.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
    throw httpError(path, status, body);
  }
  if (body.ok !== true || !('data' in body)) {
    throw contractError(`${path} (${action}) 응답에 ok:true와 data가 없어요. (응답 최상위 키: ${Object.keys(body).join(', ') || '없음'})`);
  }
  return body.data;
}

function parseAs<T>(action: string, data: unknown, parse: P<T>): T {
  try {
    return parse(data, 'data');
  } catch (e) {
    if (e instanceof FlowError && e.kind === 'contract') throw contractError(`${action} 응답이 계약과 달라요. ${e.message}`);
    throw e;
  }
}

export async function queryStaff<T>(action: QueryAction, payload: Row, parse: P<T>): Promise<T> {
  return parseAs(action, await send('query', action, payload), parse);
}

// ── requestId: 같은 사용자·기관·명령·내용의 재시도는 같은 ID를 쓰고, 성공하면 지운다.
function newUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (isObj(v)) {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable(v[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const pending = new Map<string, string>();
const running = new Map<string, Promise<unknown>>();

// 서버가 거절한 것이 분명한 실패(요청 형식·인증·권한·없음·검증)만 ID를 버린다. 네트워크·서버·응답 형식 오류·409는 결과가 불확실하므로 같은 ID로 다시 보낸다.
function isDefinite(e: unknown): boolean {
  if (!(e instanceof FlowError)) return false;
  return e.kind === 'request' || e.kind === 'auth' || e.kind === 'forbidden' || e.kind === 'not_found' || (e.kind === 'server' && e.status === 422);
}

interface Actor {
  userId: string;
  orgId: string;
}

function runCommand<T>(actor: Actor, action: CommandAction, payload: Row, parse: P<T>): Promise<T> {
  const key = `${actor.userId}/${actor.orgId}|${action}|${stable(payload)}`;
  const same = running.get(key);
  if (same) return same as Promise<T>;
  const requestId = pending.get(key) ?? newUuid();
  pending.set(key, requestId);
  const p = (async () => {
    try {
      const value = parseAs(action, await send('command', action, { ...payload, requestId }), parse);
      pending.delete(key);
      return value;
    } catch (e) {
      if (isDefinite(e)) pending.delete(key);
      throw e;
    } finally {
      running.delete(key);
    }
  })();
  running.set(key, p);
  return p;
}

/** 공유 캐시 없이 매번 새로 읽는다. 현재 사용자·기관과 모든 기준 데이터가 들어 있다. */
export async function fetchReferences(): Promise<References> {
  const refs = await queryStaff('references', {}, references);
  if (refs.currentUser.orgId !== refs.currentOrg.id) {
    throw contractError('references 응답: currentUser.orgId가 currentOrg.id와 달라요.');
  }
  return refs;
}

/**
 * 저장 명령. 저장 전에 새 references로 사용자·기관 범위를 확인한 뒤 보낸다(본문에는 사용자·기관을 넣지 않는다).
 * 저장이 끝난 뒤에는 추가 조회를 하지 않는다. 화면이 따로 다시 읽는다.
 */
export async function command<T>(action: CommandAction, payload: Row, parse: P<T>, check?: (refs: References) => void): Promise<T> {
  const refs = await fetchReferences();
  if (!refs.currentUser.active) throw new FlowError('이 계정은 비활성 상태라 저장할 수 없어요.', 'forbidden', 403, true);
  check?.(refs);
  const value = await runCommand({ userId: refs.currentUser.id, orgId: refs.currentOrg.id }, action, payload, parse);
  // 저장이 끝났다. 같은 브라우저의 다른 탭·창이 바로 다시 읽도록 알린다.
  notifyDataChanged();
  return value;
}
