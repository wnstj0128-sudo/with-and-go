import { openCall } from '../../lib/flextudio-bridge';
import { Icon } from './Icon';

// 번호가 없으면 링크를 만들지 않고 '미등록'으로 보여준다. 값을 만들어 채우지 않는다.
export function PhoneLink({ phone }: { phone: string | null | undefined }) {
  if (!phone || !phone.trim()) return <span className="text-sm text-fx-text-muted">연락처 미등록</span>;
  return (
    <a
      href={`tel:${phone}`}
      aria-label={`${phone}로 전화하기`}
      className="phone-action"
      onClick={(e) => {
        if (openCall(phone)) e.preventDefault();
      }}
    >
      <Icon name="phone" className="size-4 shrink-0" />
      <span>{phone}</span>
    </a>
  );
}
