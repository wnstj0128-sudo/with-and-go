import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listDonations } from '../api/donations';
import { STORAGE_LABEL, STORAGE_TYPES } from '../api/types';
import type { Donation, DonationStatus, StorageType } from '../api/types';
import { DonationRow } from '../components/donations/DonationRow';
import { Chips } from '../components/common/Chips';
import { Icon } from '../components/common/Icon';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { inputCls } from '../components/common/ui';
import { useOnDonationCreated } from '../components/common/donationSignal';
import { useDebounced } from '../components/common/useDebounced';
import { useResource } from '../components/common/useResource';
import { useVisiblePolling } from '../components/common/useVisiblePolling';

type GroupKey = 'all' | 'received' | 'active' | 'done' | 'market' | 'rejected';

const GROUPS: Record<GroupKey, { label: string; status?: DonationStatus[] }> = {
  all: { label: '전체' },
  received: { label: '접수', status: ['received'] },
  active: { label: '진행 중', status: ['accepted', 'in_progress'] },
  done: { label: '보관·완료', status: ['stored', 'completed'] },
  market: { label: '장터', status: ['market', 'claimed'] },
  rejected: { label: '반려', status: ['rejected'] },
};

const GROUP_OPTIONS = (Object.keys(GROUPS) as GroupKey[]).map((k) => ({ value: k, label: GROUPS[k].label }));
const STORAGE_OPTIONS: { value: 'all' | StorageType; label: string }[] = [
  { value: 'all', label: '모든 보관' },
  ...STORAGE_TYPES.map((t) => ({ value: t, label: STORAGE_LABEL[t] })),
];

const GLOW_MS = 2600;
// 신호가 연달아 오면 마지막 신호 뒤 이 시간만 기다렸다가 한 번만 읽는다.
const BATCH_MS = 400;
// 한꺼번에 많이 들어와도 빛나는 행은 가장 최근 몇 건까지만 둔다.
const MAX_ANIMATED = 6;

type Pos = { left: number; top: number };
type Snapshot = { base: Donation[]; list: Donation[] };

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 목록 안 각 행의 위치를 목록 영역 기준으로 잰다. 스크롤과 무관하다. */
function measure(grid: HTMLElement | null): Map<string, Pos> {
  const map = new Map<string, Pos>();
  if (!grid) return map;
  const origin = grid.getBoundingClientRect();
  grid.querySelectorAll<HTMLElement>('[data-donation-id]').forEach((el) => {
    const r = el.getBoundingClientRect();
    map.set(el.dataset.donationId as string, { left: r.left - origin.left, top: r.top - origin.top });
  });
  return map;
}

/** 접수 ID 기준으로, 지금 보이는 목록에 없는 새 접수만 순서대로 모은다. 같은 ID는 한 번만 센다. */
function newIds(next: Donation[], shown: Donation[]): string[] {
  const known = new Set(shown.map((d) => d.id));
  const out: string[] = [];
  for (const d of next) {
    if (!known.has(d.id)) {
      known.add(d.id);
      out.push(d.id);
    }
  }
  return out;
}

export function DonationListPage() {
  // 필터는 주소에 담아 상세 화면에서 돌아와도 유지한다.
  const [params, setParams] = useSearchParams();
  const rawG = params.get('g') as GroupKey | null;
  const group: GroupKey = rawG && rawG in GROUPS ? rawG : 'all';
  const rawT = params.get('t') as StorageType | null;
  const storage: 'all' | StorageType = rawT && STORAGE_TYPES.includes(rawT) ? rawT : 'all';
  const [q, setQ] = useState('');
  const dq = useDebounced(q);

  const setParam = (key: string, value: string) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value === 'all') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  const query = () => listDonations({ status: GROUPS[group].status, storageType: storage === 'all' ? undefined : storage, q: dq });
  const { data, error, loading, reload } = useResource(query, [group, storage, dq]);

  // 처음 불러온 목록(data)과, 새 접수 신호로 이어서 반영한 목록(live)·스크롤 중이라 보류한 목록(pending).
  // live와 pending은 어떤 data를 기준으로 만들었는지 기억해 두고, 필터가 바뀌어 data가 새로 오면 저절로 버려진다.
  const [live, setLive] = useState<Snapshot | null>(null);
  const [pending, setPending] = useState<Snapshot | null>(null);
  const list = data ? (live && live.base === data ? live.list : data) : null;
  const pendingList = data && pending && pending.base === data ? pending.list : null;
  const pendingCount = useMemo(() => (pendingList && list ? newIds(pendingList, list).length : 0), [pendingList, list]);

  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState(0);

  const gridRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const beforeRef = useRef<Map<string, Pos> | null>(null);
  const alive = useRef(true);
  const batchTimer = useRef<number | undefined>(undefined);
  const glowTimer = useRef<number | undefined>(undefined);
  const seq = useRef(0);
  const syncing = useRef(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  // 신호 처리는 렌더가 바뀌어도 최신 값을 읽어야 해서 ref로 들고 있는다.
  const dataRef = useRef(data);
  dataRef.current = data;
  const listRef = useRef(list);
  listRef.current = list;
  const queryRef = useRef(query);
  queryRef.current = query;
  const keyRef = useRef('');
  keyRef.current = `${group}|${storage}|${dq}`;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      window.clearTimeout(batchTimer.current);
      window.clearTimeout(glowTimer.current);
    };
  }, []);

  /** 새 목록을 화면에 반영한다. 이때만 기존 행이 밀려나고 새 행이 나타난다. */
  function applyList(base: Donation[], next: Donation[], added: string[]) {
    beforeRef.current = prefersReducedMotion() ? null : measure(gridRef.current);
    setFresh((prev) => new Set([...prev, ...added.slice(0, MAX_ANIMATED)]));
    setNotice(added.length);
    setLive({ base, list: next });
    setPending(null);
    window.clearTimeout(glowTimer.current);
    glowTimer.current = window.setTimeout(() => {
      setFresh(new Set());
      setNotice(0);
    }, GLOW_MS);
  }

  async function syncNew() {
    if (syncing.current) return;
    const run = ++seq.current;
    const key = keyRef.current;
    const base = dataRef.current;
    if (!base) return;
    let next: Donation[];
    syncing.current = true;
    try {
      next = await queryRef.current();
    } catch {
      if (alive.current && key === keyRef.current) setSyncError('최신 접수를 확인하지 못했어요. 연결이 돌아오면 다시 확인해요.');
      return;
    } finally { syncing.current = false; }
    if (!alive.current || run !== seq.current || key !== keyRef.current || base !== dataRef.current) return;
    setSyncError(null);
    const shown = listRef.current;
    if (!shown) return;
    const added = newIds(next, shown);
    const away = (gridRef.current?.getBoundingClientRect().top ?? 0) < 0;
    if (added.length === 0) {
      // 새 접수가 아닌 변경은 모션 없이 내용만 맞춘다. 스크롤 중이면 위치가 밀리지 않도록 건드리지 않는다.
      setLive({ base, list: next });
      setPending(null);
      return;
    }
    if (away) {
      // 새 행은 보류해도 취소·AI 결과 등 기존 행의 변경은 즉시 반영한다.
      const nextById = new Map(next.map(d => [d.id, d]));
      setLive({ base, list: shown.flatMap(d => nextById.has(d.id) ? [nextById.get(d.id)!] : []) });
      setPending({ base, list: next });
    }
    else applyList(base, next, added);
  }

  useOnDonationCreated(() => {
    window.clearTimeout(batchTimer.current);
    batchTimer.current = window.setTimeout(syncNew, BATCH_MS);
  });

  useVisiblePolling(syncNew, !!data && !loading);

  function showPending() {
    if (!pendingList || !list) return;
    applyList(pending!.base, pendingList, newIds(pendingList, list));
    const top = topRef.current;
    if (top) {
      top.focus({ preventScroll: true });
      top.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    }
  }

  // 새 접수를 반영한 직후에만 실행된다. 기존 행은 이전 위치에서 새 위치로 부드럽게 밀려난다.
  useLayoutEffect(() => {
    const before = beforeRef.current;
    beforeRef.current = null;
    const grid = gridRef.current;
    if (!before || !grid) return;
    const origin = grid.getBoundingClientRect();
    grid.querySelectorAll<HTMLElement>('[data-donation-id]').forEach((el) => {
      const was = before.get(el.dataset.donationId as string);
      if (!was) return;
      const r = el.getBoundingClientRect();
      const dx = was.left - (r.left - origin.left);
      const dy = was.top - (r.top - origin.top);
      if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    });
  }, [list]);

  return (
    <>
      <div ref={topRef} tabIndex={-1} className="scroll-mt-4 outline-none" />
      <PageHeader title="접수 현황" />
      <div className="mb-4 flex flex-col gap-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-fx-text-muted" />
          <input aria-label="검색" type="search" placeholder="품목, 기부 기관 검색" className={`${inputCls} pl-10`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Chips label="상태" value={group} onChange={(v) => setParam('g', v)} options={GROUP_OPTIONS} />
        <Chips label="보관 유형" value={storage} onChange={(v) => setParam('t', v)} options={STORAGE_OPTIONS} />
      </div>

      <p aria-live="polite" className="mb-2 text-sm text-fx-text-muted">
        {list ? `${list.length}건` : ''}
        {notice > 0 ? ` · 새 접수 ${notice}건이 들어왔어요` : ''}
        {pendingCount > 0 ? ` · 새 접수 ${pendingCount}건이 도착했어요` : ''}
      </p>

      {pendingCount > 0 && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-30 flex justify-center px-4">
          <button type="button" onClick={showPending} className="new-donation-pill">
            새 접수 {pendingCount}건
            <span aria-hidden="true">↑</span>
          </button>
        </div>
      )}

      {syncError && <p role="status" className="mb-3 text-sm text-fx-text-muted">{syncError}</p>}
      {error && <ErrorState message={`목록을 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !list && <Skeleton rows={4} />}
      {list && list.length === 0 && <EmptyState title="조건에 맞는 접수가 없어요" hint="필터를 바꾸거나 검색어를 지워 보세요." />}
      {list && list.length > 0 && (
        <div ref={gridRef} className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {list.map((d) => (
            <div key={d.id} data-donation-id={d.id} className={fresh.has(d.id) ? 'donation-new' : undefined}>
              <DonationRow donation={d} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}
