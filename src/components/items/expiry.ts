import { daysLeft } from '../common/format';

export type Tier = 'urgent' | 'soon' | 'ok';

// 3일 이내(기한 지난 것 포함)는 긴급, 7일 이내는 주의, 그 밖은 여유
export function tierOf(date: string): Tier {
  const left = daysLeft(date);
  return left <= 3 ? 'urgent' : left <= 7 ? 'soon' : 'ok';
}

export function dayLabel(date: string): string {
  const left = daysLeft(date);
  if (left < 0) return '기한 지남';
  if (left === 0) return '오늘까지';
  return `D-${left}`;
}
