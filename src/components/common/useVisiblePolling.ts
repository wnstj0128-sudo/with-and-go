import { useEffect, useRef } from 'react';

/** 서버 조회만 반복한다. 다른 기기·브라우저의 변경도 읽고 AI 실행은 하지 않는다. */
export function useVisiblePolling(refresh: () => Promise<unknown>, enabled = true, intervalMs = 5000) {
  const latest = useRef(refresh);
  latest.current = refresh;
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    let busy = false;
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!stopped && document.visibilityState === 'visible') timer = window.setTimeout(run, intervalMs);
    };
    const run = async () => {
      if (stopped || busy || document.visibilityState !== 'visible') return;
      busy = true;
      window.clearTimeout(timer);
      try { await latest.current(); } catch { /* 조회 함수가 오류 상태를 표시한다. */ }
      finally { busy = false; schedule(); }
    };
    const visible = () => {
      if (document.visibilityState === 'visible') void run();
      else window.clearTimeout(timer);
    };
    schedule();
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('focus', visible);
    window.addEventListener('online', visible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('focus', visible);
      window.removeEventListener('online', visible);
    };
  }, [enabled, intervalMs]);
}
