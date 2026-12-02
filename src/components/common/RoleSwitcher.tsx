import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { btnGhost } from './ui';

const ROLES: { to: string; title: string; desc: string; icon: IconName }[] = [
  { to: '/', title: '관리자', desc: '접수 검토·배정, 창고·운송 현황', icon: 'home' },
  { to: '/field', title: '현장 실무자', desc: '입고·운송 기록, 수량 업데이트 (모바일·태블릿)', icon: 'tasks' },
  { to: '/donor', title: '기부자', desc: '기부 접수와 진행 확인 (모바일·태블릿)', icon: 'heart' },
  { to: '/market', title: '장터', desc: '올라온 기부를 다른 업체가 가져가기', icon: 'store' },
  { to: '/design', title: '설계 문서', desc: 'ERD·화면설계·SQL', icon: 'code' },
];

export function RoleSwitcher({ className = '' }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`${btnGhost} ${className}`} onClick={() => setOpen(true)}>
        <Icon name="swap" className="size-4" />
        화면 전환
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="화면 전환">
        <ul className="flex flex-col gap-2">
          {ROLES.map((r) => (
            <li key={r.to}>
              <Link
                to={r.to}
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-center gap-3 rounded-lg border border-fx-border px-3 py-2 hover:border-fx-primary focus-visible:outline-2 focus-visible:outline-fx-primary"
              >
                <Icon name={r.icon} className="size-5 shrink-0 text-fx-primary" />
                <span className="min-w-0">
                  <span className="block font-medium">{r.title}</span>
                  <span className="block text-sm text-fx-text-muted">{r.desc}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Dialog>
    </>
  );
}
