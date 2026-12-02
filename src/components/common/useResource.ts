import { useCallback, useEffect, useRef, useState } from 'react';

// 새로 읽기 시작할 때(조건이 바뀌거나 다시 불러올 때) 이전 데이터를 먼저 비운다. 낡은 데이터의 버튼이 남아 있지 않게 한다.
export function useResource<T>(fetcher: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const generation = useRef(0);
  const refreshing = useRef(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  useEffect(() => {
    let cancelled = false;
    generation.current += 1;
    setData(null);
    setError(null);
    setLoading(true);
    fetchRef
      .current()
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : '불러오지 못했어요.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  // 자동 재조회는 현재 내용을 유지한다. 초기 로딩·조건 변경과 충돌한 응답은 버린다.
  const refresh = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    const run = generation.current;
    try {
      const next = await fetchRef.current();
      if (run === generation.current) { setData(next); setError(null); }
    } catch (e) {
      if (run === generation.current) setError(e instanceof Error ? e.message : '최신 정보를 확인하지 못했어요.');
    } finally { refreshing.current = false; }
  }, []);
  useEffect(() => () => { generation.current += 1; }, []);
  return { data, error, loading, reload, refresh };
}
