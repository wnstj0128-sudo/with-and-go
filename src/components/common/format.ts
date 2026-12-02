const dateTimeFmt = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const dateFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'numeric', day: 'numeric' });
const monthDayFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' });
const todayFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'long' });
const numFmt = new Intl.NumberFormat('ko-KR');

export const fmtDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const fmtDate = (d: string) => dateFmt.format(new Date(`${d}T12:00:00+09:00`));
export const fmtMonthDay = (iso: string) => monthDayFmt.format(new Date(iso));
export const fmtToday = () => todayFmt.format(new Date());
export const fmtNum = (n: number) => numFmt.format(n);

export function daysLeft(date: string): number {
  return Math.floor((new Date(`${date}T23:59:59+09:00`).getTime() - Date.now()) / 86400000);
}

// 요약의 첫 문장과 나머지를 나눈다. 목록에서는 첫 문장만, 상세에서는 나머지를 펼쳐 보여준다.
export function splitSummary(text: string): [string, string] {
  const i = text.search(/[.!?]\s/);
  return i === -1 ? [text, ''] : [text.slice(0, i + 1), text.slice(i + 1).trim()];
}

// 수량 정보를 이 시간 넘게 확인하지 않으면 "확인 필요"로 표시한다.
export const STALE_HOURS = 24;
export const isStale = (iso: string) => Date.now() - new Date(iso).getTime() > STALE_HOURS * 3600e3;
