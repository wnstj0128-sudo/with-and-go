import { useCallback, useEffect, useRef, useState } from 'react';
import { getAiSummary, requestAiReview } from '../../api/donations';
import { FlowError } from '../../api/flows';
import type { AiSummary } from '../../api/types';

const POLL_MS = 2500;
const SLOW_MS = 60_000;
const PENDING: AiSummary = { state: 'pending', text: '', source: 'flow', generatedAt: null };

// 저장된 AI 검토 결과를 읽는다. 열 때마다 AI를 실행하지 않고, 대기·pending일 때만 이 접수 한 건을 다시 읽는다.
// 400·401·403·404와 응답 형식 오류는 같은 요청을 반복해도 달라지지 않으므로 자동 재조회를 멈춘다.
// /aireview는 request()에서만 실행한다. request()는 사람이 버튼을 눌렀을 때만 불린다.
export function useAiSummary(donationId: string, stored: AiSummary | null) {
  const [summary, setSummary] = useState<AiSummary | null>(stored);
  const [error, setError] = useState<string | null>(null);
  const [halted, setHalted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const [slow, setSlow] = useState(false);
  const idRef = useRef(donationId);
  const seqRef = useRef(0);
  const readingRef = useRef(new Set<string>());
  // /aireview를 기다리는 접수 id별로 잠가, 화면 이동 중에도 연속 클릭을 막는다.
  const inflightRef = useRef(new Set<string>());
  idRef.current = donationId;

  // 다른 접수로 옮기거나 상세를 다시 받으면, 진행 중이던 조회의 응답은 버린다.
  // 요청 중인 접수로 돌아오면 요청 중 표시도 이어간다.
  useEffect(() => {
    seqRef.current += 1;
    setSummary(stored);
    setError(null);
    setHalted(false);
    setRequesting(inflightRef.current.has(donationId));
  }, [donationId, stored]);

  const read = useCallback(async () => {
    const id = donationId;
    if (readingRef.current.has(id)) return;
    readingRef.current.add(id);
    const seq = ++seqRef.current;
    try {
      const next = await getAiSummary(id);
      if (seq !== seqRef.current || idRef.current !== id) return;
      setSummary(next);
      setError(null);
      setHalted(false);
    } catch (e) {
      if (seq !== seqRef.current || idRef.current !== id) return;
      setError(e instanceof Error ? e.message : '검토 결과를 불러오지 못했어요.');
      setHalted(e instanceof FlowError && e.permanent);
    } finally { readingRef.current.delete(id); }
  }, [donationId]);

  useEffect(() => { void read(); }, [read]);

  const waiting = !requesting && !halted && (summary?.state === 'pending' || summary?.state === 'waiting');
  useEffect(() => {
    if (!waiting) {
      setSlow(false);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - started > SLOW_MS) setSlow(true);
      void read();
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [waiting, read]);

  // 화면으로 돌아오면 최신 결과를 한 번 다시 확인한다.
  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible') void read();
    };
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [read]);

  // 저장된 결과만 다시 읽는다. AI는 실행하지 않는다.
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await read();
    setRefreshing(false);
  }, [read]);

  // 명시적인 검토 요청에서만 /aireview를 실행하고, 끝나면 같은 접수의 저장된 결과(/airesult)를 읽는다.
  // 결과를 읽을 때까지 요청 중으로 두어, 이전 의견이 잠깐 비치거나 버튼이 다시 눌리지 않게 한다.
  const request = useCallback(async () => {
    const id = donationId;
    if (inflightRef.current.has(id)) return;
    inflightRef.current.add(id);
    setRequesting(true);
    setError(null);
    let failed: string | null = null;
    try {
      await requestAiReview(id);
    } catch (e) {
      failed = e instanceof Error ? e.message : 'AI 검토를 요청하지 못했어요.';
    }
    try {
      if (idRef.current === id) await read();
    } finally {
      inflightRef.current.delete(id);
      if (idRef.current === id) {
        setRequesting(false);
        if (failed) setError(failed);
      }
    }
  }, [donationId, read]);

  return { summary: requesting ? PENDING : summary, error, refreshing, requesting, slow, refresh, request };
}
