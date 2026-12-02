import { NavLink, Outlet } from 'react-router-dom';
import { Brand } from './Brand';
import { CurrentOrgChip } from './CurrentOrgChip';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { RoleSwitcher } from './RoleSwitcher';
import { ThemeToggle } from './ThemeToggle';
import { useCurrentOrg } from './useCurrentOrg';

const NAV: { to: string; label: string; short: string; icon: IconName; end?: boolean }[] = [
  { to: '/', label: '홈', short: '홈', icon: 'home', end: true },
  { to: '/donations', label: '접수 현황', short: '접수', icon: 'inbox' },
  { to: '/items', label: '물품 목록', short: '물품', icon: 'boxes' },
  { to: '/warehouses', label: '창고·인프라', short: '창고', icon: 'warehouse' },
  { to: '/shipments', label: '운송 추적', short: '운송', icon: 'truck' },
  { to: '/market', label: '장터', short: '장터', icon: 'store' },
];

// 관리자 화면: PC는 왼쪽 메뉴, 폰·태블릿은 하단 탭
export function AppShell() {
  const org = useCurrentOrg();
  return (
    <div className="app-shell min-h-screen bg-fx-background text-fx-text lg:grid lg:grid-cols-[16.5rem_1fr]">
      <aside className="app-sidebar sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto p-5 lg:flex">
        <div className="px-3 pt-2">
          <Brand />
        </div>
        <div className="mx-2 h-px bg-fx-border" aria-hidden="true" />
        <CurrentOrgChip name={org.data?.name} error={org.error} />
        <nav aria-label="관리 메뉴" className="flex flex-col gap-1">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex min-h-12 items-center gap-3 rounded-2xl px-3 text-sm font-bold focus-visible:outline-2 focus-visible:outline-fx-primary ${
                  isActive ? 'bg-fx-surface text-fx-text shadow-sm' : 'text-fx-text-muted hover:text-fx-text'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`grid size-8 shrink-0 place-items-center rounded-xl shadow-sm ${
                      isActive ? 'bg-fx-primary text-fx-on-primary' : 'bg-fx-surface text-fx-primary'
                    }`}
                  >
                    <Icon name={n.icon} className="size-4" />
                  </span>
                  {n.label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-2">
          <RoleSwitcher className="flex-1" />
          <ThemeToggle />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-fx-border bg-fx-background px-4 py-2 lg:hidden">
          <div className="flex min-w-0 flex-col">
            <Brand />
            <div className="mt-0.5 max-w-32 sm:max-w-none">
              <p className="truncate text-xs text-fx-text-muted">{org.data?.name ?? ' '}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <RoleSwitcher />
          </div>
        </header>
        <main className="app-main mx-auto w-full max-w-7xl px-4 pb-28 pt-5 lg:px-8 lg:pb-10 lg:pt-8">
          <Outlet />
        </main>
      </div>

      <nav aria-label="관리 메뉴" className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-6 border-t border-fx-border bg-fx-background lg:hidden">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-xs font-medium focus-visible:outline-2 focus-visible:outline-fx-primary ${
                isActive ? 'text-fx-primary' : 'text-fx-text-muted'
              }`
            }
          >
            <Icon name={n.icon} className="size-6" />
            {n.short}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

// 현장 화면 상단에서 쓰는 현재 기관 이름
export function CurrentOrgLine() {
  const { data } = useCurrentOrg();
  return <p className="truncate text-xs text-fx-text-muted">{data?.name ?? ' '}</p>;
}
