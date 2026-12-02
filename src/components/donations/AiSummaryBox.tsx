import type { AiSummary } from '../../api/types';
import { Pill } from '../common/Badge';
import type { Tone } from '../common/Badge';
import { fmtDateTime } from '../common/format';
import { btnGhost, card } from '../common/ui';
import { layoutAiReviewText, splitAiReviewText } from './aiReviewText';

const recommendationLabel = {
  accept: '수락 추천',
  market: '장터 공유 추천',
  hold: '확인 필요',
  reject: '반려 추천',
} as const;

const recommendationTone: Record<keyof typeof recommendationLabel, Tone> = {
  accept: 'primary',
  market: 'secondary',
  hold: 'warning',
  reject: 'error',
};

function AiMark() {
  return (
    <svg className="ai-review-mark" width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true" focusable="false">
      <path d="M15 2C16.5 10.3 19.7 13.5 28 15C19.7 16.5 16.5 19.7 15 28C13.5 19.7 10.3 16.5 2 15C10.3 13.5 13.5 10.3 15 2Z" fill="currentColor" />
      <path d="M25 1L26.1 4.9L30 6L26.1 7.1L25 11L23.9 7.1L20 6L23.9 4.9L25 1Z" fill="currentColor" opacity=".55" />
    </svg>
  );
}

interface Props {
  summary: AiSummary;
  /** AI 검토를 실제로 요청한다(/aireview). 사람이 버튼을 눌렀을 때만 불린다. 저장된 결과를 다시 읽는 onRefresh와는 다른 동작이다. */
  onRetry?: () => void;
  /** 저장된 결과만 다시 읽는다. AI는 실행하지 않는다. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** 이 화면에서 AI 검토를 실제로 요청해 기다리는 중. DB에 남아 있는 오래된 pending과 구분한다. */
  requesting?: boolean;
  error?: string | null;
  /** DB의 pending이 오래 이어질 때 다시 요청을 안내한다. */
  slow?: boolean;
}

export function AiSummaryBox({ summary, onRetry, onRefresh, refreshing = false, requesting = false, error, slow = false }: Props) {
  const state = summary.state;
  const review = state === 'ready' ? splitAiReviewText(summary.text) : null;
  const layout = review ? layoutAiReviewText(review) : null;
  const showActions = state !== 'pending' || slow || requesting || Boolean(error);
  const retryLabel = requesting
    ? 'AI 검토 중…'
    : state === 'ready'
      ? 'AI 의견 새로고침'
      : state === 'failed' || state === 'pending'
        ? 'AI 검토 다시 요청'
        : 'AI 검토 요청';
  return (
    <section className={`${card} ai-review p-5`} aria-label="AI 검토 의견">
      <div className="ai-review-header">
        <div className="flex min-w-0 items-center gap-2.5">
          <AiMark />
          <h2 className="text-base font-semibold">AI 검토 의견</h2>
        </div>
        {state === 'ready' && summary.recommendation && (
          <Pill tone={recommendationTone[summary.recommendation]}>{recommendationLabel[summary.recommendation]}</Pill>
        )}
      </div>
      <div aria-live="polite" className="ai-review-content">
        {state === 'pending' && (
          <p className="ai-review-pending flex items-center gap-2 text-sm text-fx-text-muted">
            <span aria-hidden="true" className="inline-block size-3 animate-spin rounded-full border-2 border-fx-primary border-t-transparent motion-reduce:animate-none" />
            {requesting ? 'AI 검토 중…' : 'AI가 검토하고 있어요'}
          </p>
        )}
        {state === 'waiting' && (
          <>
            <p className="text-sm text-fx-text-muted">AI 검토 대기</p>
            <p className="mt-1 text-sm text-fx-text-muted">아직 검토가 실행되지 않았어요. 아래 버튼으로 요청할 수 있어요.</p>
          </>
        )}
        {state === 'failed' && <p className="text-sm text-fx-error">검토의견을 불러오지 못했어요</p>}
        {review && (
          <>
            {layout ? (
              <div className="ai-review-overview">
                <p className="ai-review-reason">{layout.summaryLines[0]}</p>
                <p className="ai-review-decision">{layout.summaryLines[1]}</p>
              </div>
            ) : (
              <p className="ai-review-headline ai-review-legacy">{review.headline}</p>
            )}
            {review.details && (
              <details key={summary.text} className="ai-review-details mt-2">
                <summary className="cursor-pointer text-sm text-fx-text-muted focus-visible:outline-2 focus-visible:outline-fx-primary">판단 근거 보기</summary>
                {layout ? (
                  <div className="ai-review-evidence">
                    <ul className="ai-review-factors" aria-label="판단 근거 항목">
                      {layout.factors.map((factor) => (
                        <li className="ai-review-factor" key={factor.title}>
                          <h3>{factor.title}</h3>
                          <dl className="ai-review-fact-lines">
                            <div><dt>확인</dt><dd>{factor.observation}</dd></div>
                            <div><dt>평가</dt><dd>{factor.evaluation}</dd></div>
                          </dl>
                        </li>
                      ))}
                    </ul>
                    {layout.sections.map((section) => (
                      <section className="ai-review-followup" aria-label={section.title} key={section.title}>
                        <h3>{section.title}</h3>
                        {section.kind === 'text' ? <p>{section.items[0]}</p> : section.kind === 'ordered' ? (
                          <ol>{section.items.map((item, index) => <li key={index}>{item}</li>)}</ol>
                        ) : (
                          <ul>{section.items.map((item, index) => <li key={index}>{item}</li>)}</ul>
                        )}
                      </section>
                    ))}
                  </div>
                ) : (
                  <p className="ai-review-legacy">{review.details}</p>
                )}
              </details>
            )}
          </>
        )}
        {slow && state === 'pending' && !requesting && (
          <p className="mt-2 text-sm text-fx-text-muted">검토가 오래 멈춰 있어요. 결과 다시 불러오기로 저장된 상태를 확인하고, 그대로면 AI 검토를 다시 요청해 주세요.</p>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-fx-error">
            {error}
          </p>
        )}
        {showActions && (
          <div className="mt-3 flex flex-wrap gap-2">
            {onRetry && (state !== 'pending' || slow || requesting) && (
              <button type="button" className={btnGhost} onClick={onRetry} disabled={requesting} aria-busy={requesting}>
                {retryLabel}
              </button>
            )}
            {onRefresh && (
              <button type="button" className={btnGhost} onClick={onRefresh} disabled={refreshing || requesting}>
                {refreshing ? '확인 중…' : '결과 다시 불러오기'}
              </button>
            )}
          </div>
        )}
      </div>
      {summary.generatedAt && <p className="ai-review-time text-xs tabular-nums text-fx-text-muted">{fmtDateTime(summary.generatedAt)}</p>}
    </section>
  );
}
