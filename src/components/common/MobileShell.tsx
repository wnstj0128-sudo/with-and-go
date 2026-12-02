import { NavLink, Outlet } from 'react-router-dom';
import { Brand } from './Brand';
import { CurrentOrgLine } from './AppShell';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { RoleSwitcher } from './RoleSwitcher';
import { ThemeToggle } from './ThemeToggle';

type Variant = 'field' | 'donor';

const VARIANTS: Record<Variant, { title: string; width: string; tabs: { to: string; label: string; icon: IconName; end?: boolean }[] }> = {
  field: {
    title: '현장 업무',
    width: 'max-w-4xl',
    tabs: [
      { to: '/field', label: '오늘 할 일', icon: 'tasks', end: true },
      { to: '/field/stock', label: '수량 업데이트', icon: 'boxes' },
    ],
  },
  donor: {
    title: '기부하기',
    width: 'max-w-2xl',
    tabs: [
      { to: '/donor', label: '기부 접수', icon: 'heart', end: true },
      { to: '/donor/mine', label: '내 기부', icon: 'list' },
    ],
  },
};

// 기부자·현장 실무자 화면: 폰과 태블릿에서 쓰는 앱형 레이아웃 (상단 바 + 하단 탭)
export function MobileShell({ variant }: { variant: Variant }) {
  const v = VARIANTS[variant];
  return (
    <div className="min-h-screen bg-fx-background text-fx-text">
      <header className="sticky top-0 z-20 border-b border-fx-border bg-fx-background">
        <div className={`mx-auto flex ${v.width} items-center justify-between gap-3 px-4 py-2`}>
          <div className="min-w-0">
            <Brand />
            <p className="mt-0.5 truncate text-xs text-fx-text-muted">
              {v.title}
              {variant === 'field' && ' · '}
              {variant === 'field' && <CurrentOrgLineInline />}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <RoleSwitcher />
          </div>
        </div>
      </header>
      <main className={`mx-auto w-full ${v.width} px-4 pb-28 pt-5`}>
        <Outlet />
      </main>
      <nav aria-label={`${v.title} 메뉴`} className="fixed inset-x-0 bottom-0 z-20 border-t border-fx-border bg-fx-background">
        <div className={`mx-auto grid h-16 ${v.width} grid-cols-2`}>
          {v.tabs.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-fx-primary ${
                  isActive ? 'text-fx-primary' : 'text-fx-text-muted'
                }`
              }
            >
              <Icon name={t.icon} className="size-6" />
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}

function CurrentOrgLineInline() {
  return <span className="inline-block max-w-32 truncate align-bottom"><CurrentOrgLine /></span>;
}
