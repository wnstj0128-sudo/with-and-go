import { flowStageHeaders } from '../lib/flow-stage';

const BASE = import.meta.env.VITE_FLEX_FLOW_BASE_URL?.trim().replace(/\/+$/, '');

export type Row = Record<string, unknown>;
export const isObj = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * 실패의 종류.
 *  auth       401  로그인 세션(FlexApp-Token 쿠키)이 요청에 없거나 만료됨
 *  forbidden  403  로그인은 됐지만 사용자 매핑이 없거나 권한이 없음
 *  request    400  요청 입력이 플로우 입력 형식을 어김
 *  not_found  404  요청한 대상이 없음 (접수 ID가 없거나, 플로우가 이 단계에 배포되지 않음)
 *  server     그 밖의 HTTP 오류 (5xx 등)
 *  network    서버에 닿지 못함
 *  contract   200이지만 응답 본문이 계약과 다름
 */
export type FlowErrorKind = 'auth' | 'forbidden' | 'request' | 'not_found' | 'server' | 'network' | 'contract';

/** permanent가 true면 같은 요청을 반복해도 결과가 달라지지 않는다 (400·401·403·404, 응답 형식 오류). */
export class FlowError extends Error {
  readonly kind: FlowErrorKind;
  readonly status: number | null;
  readonly permanent: boolean;
  constructor(message: string, kind: FlowErrorKind, status: number | null = null, permanent = false) {
    super(message);
    this.name = 'FlowError';
    this.kind = kind;
    this.status = status;
    this.permanent = permanent;
  }
}

export const contractError = (message: string) => new FlowError(message, 'contract', null, true);

const MESSAGE_KEYS = ['detail', 'error', 'message', 'errorCode'] as const;

function messageOf(v: unknown): string | null {
  if (!isObj(v)) return null;
  for (const k of MESSAGE_KEYS) {
    const x = v[k];
    if (typeof x === 'string' && x) return x;
    if (isObj(x) && typeof x.message === 'string' && x.message) return x.message;
  }
  return null;
}

// 본문 맨 위, 또는 END 노드 값 바로 아래에 담긴 오류 문구만 읽는다 (더 깊이 뒤지지 않는다).
function errorIn(body: unknown): string | null {
  const top = messageOf(body);
  if (top) return top;
  if (!isObj(body)) return null;
  for (const v of Object.values(body)) {
    const m = messageOf(v);
    if (m) return m;
  }
  return null;
}

const codeOf = (body: unknown): string => (isObj(body) && typeof body.errorCode === 'string' ? ` (${body.errorCode})` : '');

export function httpError(path: string, status: number, body: unknown): FlowError {
  const said = errorIn(body);
  if (status === 401) {
    return new FlowError(`로그인 정보가 확인되지 않아요. 플렉스튜디오에 로그인한 상태로 앱을 열어 주세요.${codeOf(body)}`, 'auth', 401, true);
  }
  if (status === 403) {
    return new FlowError(`이 계정으로는 접수 데이터를 볼 수 없어요. 사용자 정보가 연결돼 있지 않거나 권한이 없어요.${said ? ` (${said})` : ''}`, 'forbidden', 403, true);
  }
  if (status === 404) {
    if ((path === '/sql-query' || path === '/sql-save') && said === 'route not found') {
      return new FlowError('실무자 데이터 연결이 아직 준비되지 않았어요. 관리자에게 연결 상태를 확인해 주세요.', 'not_found', 404, true);
    }
    return new FlowError(
      said ?? `요청한 대상을 찾을 수 없어요. 접수가 없거나 ${path} 플로우가 현재 단계에 배포되지 않았을 수 있어요. (HTTP 404)`,
      'not_found',
      404,
      true,
    );
  }
  if (status === 400) return new FlowError(said ?? `${path} 요청 형식이 맞지 않아요. (HTTP 400)`, 'request', 400, true);
  return new FlowError(said ?? `${path} 서버 오류가 났어요. (HTTP ${status})`, 'server', status, false);
}

/** 게이트웨이 플로우를 부른다. 세션은 .flextudio.com 쿠키로 실리므로 credentials: 'include'만 필요하다. HTTP 200이어도 본문이 비었으면 오류로 처리한다. */
export async function callFlow(path: string, input: Row = {}): Promise<unknown> {
  let res: Response;
  try {
    if (!BASE) throw new Error('VITE_FLEX_FLOW_BASE_URL is not configured');
    res = await fetch(`${BASE}${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...flowStageHeaders(path) },
      body: JSON.stringify(input),
    });
  } catch {
    throw new FlowError('서버에 연결하지 못했어요. 네트워크 상태를 확인하고 다시 시도해 주세요.', 'network');
  }
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }
  if (!res.ok) throw httpError(path, res.status, body);
  if (!isObj(body)) throw contractError(`${path} 응답이 비어 있어요.`);
  return body;
}

/**
 * 응답에서 계약 형식의 값을 꺼낸다. 확인하는 위치는 두 곳뿐이다.
 *  1) 응답 최상위가 곧 계약 객체인 경우 (END 노드를 하나로 합친 플로우)
 *  2) 응답이 'END 노드 id → 값' 맵인 경우: 최상위 값 중 계약 형식인 것이 정확히 하나여야 한다 (게이트웨이 문서의 200 스키마)
 * 더 깊은 곳은 찾지 않는다. 찾지 못하면 플로우가 돌려준 오류 문구나 응답 최상위 키를 담아 던진다.
 */
export function unwrapEnd(body: unknown, path: string, expect: string, matches: (n: Row) => boolean): Row {
  if (!isObj(body)) throw contractError(`${path} 응답이 객체가 아니에요.`);
  if (matches(body)) return body;
  const nodes = Object.entries(body).filter(([, v]) => isObj(v) && matches(v));
  if (nodes.length === 1) return nodes[0][1] as Row;
  if (nodes.length > 1) {
    throw contractError(`${path} 응답에서 ${expect} 형식인 END 노드가 ${nodes.length}개예요. (${nodes.map(([k]) => k).join(', ')})`);
  }
  const keys = Object.keys(body).join(', ') || '없음';
  throw contractError(errorIn(body) ?? `${path} 응답에서 ${expect} 형식을 찾지 못했어요. (응답 최상위 키: ${keys})`);
}

/**
 * 응답 최상위가 곧 계약 객체인 조회용. END 노드 id 아래를 찾지 않는다.
 * required 키가 하나라도 빠지면 계약 오류다. 값이 null이거나 빈 배열인 것은 정상이라 그대로 둔다.
 */
export function readContract(body: unknown, path: string, required: string[]): Row {
  if (!isObj(body)) throw contractError(`${path} 응답이 객체가 아니에요.`);
  const missing = required.filter((k) => !(k in body));
  if (missing.length === 0) return body;
  const keys = Object.keys(body).join(', ') || '없음';
  throw contractError(errorIn(body) ?? `${path} 응답에 ${missing.join(', ')} 필드가 없어요. (응답 최상위 키: ${keys})`);
}
