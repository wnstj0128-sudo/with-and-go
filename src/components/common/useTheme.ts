import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const KEY = 'nanumhub-theme';
const listeners = new Set<() => void>();

function readStored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : null;
  } catch {
    return null;
  }
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  listeners.forEach((fn) => fn());
}

// 저장된 선택이 없으면 다크로 시작한다.
export function initTheme() {
  apply(readStored() ?? 'dark');
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function current(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current);
  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
    } catch {
      // 저장이 막힌 환경에서는 이번 화면에서만 바뀐다.
    }
    apply(next);
  };
  return { theme, toggle };
}
