import { callFlow, contractError, FlowError, unwrapEnd } from './flows';
import type { Row } from './flows';
import type { AiSummary } from './types';
import { queryStaff } from './staffFlows';
import { donationPage } from './staffDto';

// 저장된 AI 검토 결과(/airesult)와 AI 검토 실행(/aireview).
// 접수 목록·상세는 /staff-query의 donations로 읽는다(src/api/donations.ts).
//
//  /airesult   입력 {donation_id}  → {donation_id, ai_summary, ai_recommendation, ai_summary_state, ai_summary_source}
//  /aireview   입력 {donation_id}  → {state, text, recommendation, source}  (명시적 요청에서만 호출)

const RECOMMENDATIONS = ['accept', 'hold', 'reject', 'market'] as const;

function scope<T>(label: string, fn: () => T): T {
  try {
    return fn();
  } catch (e) {
    if (e instanceof FlowError) throw contractError(`${label}: ${e.message}`);
    throw e;
  }
}

const need = (r: Row, key: string): unknown => {
  if (!(key in r) || r[key] === undefined) throw contractError(`${key} 값이 없어요.`);
  return r[key];
};
function oneOf<T extends string>(r: Row, key: string, list: readonly T[]): T {
  const v = need(r, key);
  if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T;
  throw contractError(`${key} 값이 올바르지 않아요: ${String(v)}`);
}

/** AI 검토 결과 필드를 앱 타입으로 바꾼다. 누락·잘못된 값은 대기로 숨기지 않고 오류로 던진다. */
export function mapAiSummary(r: Row): AiSummary {
  const state = oneOf(r, 'ai_summary_state', ['pending', 'ready', 'failed'] as const);
  const source = oneOf(r, 'ai_summary_source', ['sample', 'flow'] as const);
  const textRaw = need(r, 'ai_summary');
  if (textRaw !== null && typeof textRaw !== 'string') throw contractError('ai_summary 값이 문자열이 아니에요.');
  const recRaw = need(r, 'ai_recommendation');
  if (recRaw !== null && !(RECOMMENDATIONS as readonly unknown[]).includes(recRaw)) {
    throw contractError(`ai_recommendation 값이 올바르지 않아요: ${String(recRaw)}`);
  }
  if (state === 'failed') return { state: 'failed', text: '', source, generatedAt: null };
  // pending인데 출처가 샘플이면 실제로 돌고 있는 검토가 아니라 아직 실행된 적 없는 값이다. 검토 대기로 둔다.
  if (state === 'pending') {
    return source === 'sample'
      ? { state: 'waiting', text: '', source: 'sample', generatedAt: null }
      : { state: 'pending', text: '', source, generatedAt: null };
  }
  // ready: 샘플 데이터만 있으면 실제 결과처럼 보이지 않게 '검토 대기'로 둔다.
  if (source === 'sample') return { state: 'waiting', text: '', source: 'sample', generatedAt: null };
  const text = (textRaw ?? '').trim();
  if (!text) throw contractError('ai_summary_state가 ready인데 ai_summary가 비어 있어요.');
  return { state: 'ready', text, recommendation: (recRaw as AiSummary['recommendation'] | null) ?? undefined, source, generatedAt: null };
}

/** DB에 저장된 AI 검토 결과만 읽는다. AI를 실행하지 않는다. */
export async function getAiSummary(id: string): Promise<AiSummary> {
  // 직원용 서버 조회가 실제 AI job의 대기/실행/실패를 함께 판별한다.
  const page = await queryStaff('donations', { donationId: id }, donationPage);
  if (page.total !== 1 || page.items.length !== 1 || page.items[0].id !== id || page.limit !== 1 || page.offset !== 0) {
    throw contractError('요청한 접수의 AI 검토 상태를 확인하지 못했어요.');
  }
  return page.items[0].aiSummary;
}

/** AI 검토를 실제로 실행하고 DB에 저장한다. 명시적인 검토 요청 버튼에서만 부른다. 결과는 getAiSummary로 다시 읽는다. */
export async function requestAiReview(id: string): Promise<void> {
  const body = await callFlow('/aireview', { donation_id: id });
  unwrapEnd(body, '/aireview', '{state, text, recommendation, source}', (n) => typeof n.state === 'string');
}
