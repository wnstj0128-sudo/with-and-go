import { DONATION_STATUS_LABEL, STORAGE_LABEL } from '../../api/types';
import type { DonationStatus, StorageType } from '../../api/types';
import { daysLeft } from './format';

const TONE = {
  info: 'border-fx-info text-fx-info',
  success: 'border-fx-success text-fx-success',
  warning: 'border-fx-warning text-fx-warning',
  error: 'border-fx-error text-fx-error',
  primary: 'border-fx-primary text-fx-primary',
  secondary: 'border-fx-secondary text-fx-secondary',
  accent: 'border-fx-accent text-fx-accent',
  frozen: 'border-fx-data-5 text-fx-data-5',
  muted: 'border-fx-border text-fx-text-muted',
};
export type Tone = keyof typeof TONE;

export function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium ${TONE[tone]}`}>{children}</span>
  );
}

const STATUS_TONE: Record<DonationStatus, Tone> = {
  received: 'muted',
  accepted: 'primary',
  in_progress: 'primary',
  stored: 'primary',
  completed: 'success',
  market: 'secondary',
  claimed: 'secondary',
  rejected: 'error',
};

export function StatusBadge({ status }: { status: DonationStatus }) {
  return <Pill tone={STATUS_TONE[status]}>{DONATION_STATUS_LABEL[status]}</Pill>;
}

// 보관 유형은 분류 정보라서 색 없이 짧은 글자로만 보여준다. 강한 색은 상태·긴급도에 남긴다.
export function StorageTag({ type }: { type: StorageType }) {
  return <span className="whitespace-nowrap text-xs font-medium text-fx-text-muted">{STORAGE_LABEL[type]}</span>;
}

// 기한이 7일 안으로 들어왔을 때만 배지로 강조한다. 멀리 남았으면 글자로만 보여준다.
export function ExpiryTag({ date }: { date: string }) {
  const left = daysLeft(date);
  const label = left <= 0 ? '기한 D-day' : `기한 D-${left}`;
  if (left > 7) return <span className="whitespace-nowrap text-xs tabular-nums text-fx-text-muted">{label}</span>;
  return <Pill tone={left <= 3 ? 'error' : 'warning'}>{label}</Pill>;
}
