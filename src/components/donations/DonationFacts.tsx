import { DONATION_STATUS_LABEL, STORAGE_LABEL } from '../../api/types';
import type { Donation } from '../../api/types';
import { daysLeft, fmtNum } from '../common/format';
import { Icon } from '../common/Icon';
import { PhoneLink } from '../common/PhoneLink';

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' });
const dayParts = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short' });
const timeFmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function dayText(iso: string): string {
  const parts = dayParts.formatToParts(new Date(iso));
  const pick = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${pick('month').replace(/\D/g, '')}월 ${pick('day').replace(/\D/g, '')}일(${pick('weekday')})`;
}

// 한국 시간 기준으로 날짜가 같으면 날짜를 한 번만, 다르면 양쪽 날짜를 모두 보여준다.
function pickupWindow(from: string, to: string): string {
  const a = new Date(from);
  const b = new Date(to);
  if (dayKey.format(a) === dayKey.format(b)) return `${dayText(from)} ${timeFmt.format(a)}–${timeFmt.format(b)}`;
  return `${dayText(from)} ${timeFmt.format(a)} – ${dayText(to)} ${timeFmt.format(b)}`;
}

function expiryDday(date: string): { label: string; tone: string } {
  const left = daysLeft(date);
  if (left < 0) return { label: '기한 지남', tone: 'receipt-dday--error' };
  if (left === 0) return { label: '오늘까지', tone: 'receipt-dday--error' };
  return { label: `D-${left}`, tone: left <= 3 ? 'receipt-dday--error' : left <= 7 ? 'receipt-dday--warning' : '' };
}

export function DonationFacts({ donation: d }: { donation: Donation }) {
  const dday = expiryDday(d.expiryDate);
  const [y, m, day] = d.expiryDate.split('-');
  return (
    <section className="receipt-card" aria-label="기부 정보">
      <div className="receipt-head">
        <div>
          <p className="receipt-quantity">
            <strong>{fmtNum(d.quantity)}</strong>
            <span>{d.unit}</span>
          </p>
          <p className="receipt-sub">
            {fmtNum(d.boxes)}박스 · 박스당 {fmtNum(d.perBox)}
            {d.unit}
          </p>
        </div>
        <p className="receipt-state">
          <span>{DONATION_STATUS_LABEL[d.status]}</span>
          <span>{STORAGE_LABEL[d.storageType]} 보관</span>
        </p>
      </div>

      <div className="receipt-expiry">
        <span className="receipt-label">소비기한</span>
        <span className="receipt-expiry-value">
          <time dateTime={d.expiryDate}>{`${y}.${m}.${day}.`}</time>
          <strong className={`receipt-dday ${dday.tone}`}>{dday.label}</strong>
        </span>
      </div>

      <section className="receipt-group" aria-labelledby="receipt-pickup">
        <h3 id="receipt-pickup" className="receipt-group-title">수거 정보</h3>
        <p className="receipt-address">{d.pickupAddress}</p>
        <p className="receipt-time">
          <Icon name="clock" className="size-4 shrink-0" />
          <time dateTime={d.pickupFrom}>{pickupWindow(d.pickupFrom, d.pickupTo)}</time>
        </p>
        {d.memo && (
          <p className="receipt-memo">
            <span className="receipt-label">메모</span>
            <span>{d.memo}</span>
          </p>
        )}
      </section>

      {d.receivingOrgName && (
        <p className="flex flex-wrap items-baseline gap-2 text-sm">
          <span className="receipt-label">받는 기관</span>
          <strong>{d.receivingOrgName}</strong>
        </p>
      )}

      <div className="receipt-contact">
        <div className="receipt-contact-row">
          <p className="receipt-person">
            <span className="receipt-label">{d.donorPersonId ? '기부자' : '담당자'}</span>
            <strong>{d.donorContact || d.donorName}</strong>
          </p>
          <PhoneLink phone={d.donorPhone} />
        </div>
        {d.donorEmail && (
          <p className="receipt-mail">
            <Icon name="mail" className="size-4 shrink-0" />
            <a href={`mailto:${d.donorEmail}`}>{d.donorEmail}</a>
          </p>
        )}
      </div>

      <p className="receipt-code">
        <span>접수번호</span>
        <span>{d.code}</span>
      </p>
    </section>
  );
}
