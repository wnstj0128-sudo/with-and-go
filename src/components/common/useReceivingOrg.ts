import { useCallback, useState } from 'react';
import { isUuid } from '../../api/staffDto';

const KEY = 'nanum.receivingOrg';

// 기부받을 기관 선택만 이 기기에 기억해 다음부터 다시 고르지 않게 한다. 본인 판정이나 권한에는 쓰지 않는다.
// 예전 기부 업체 선택(nanum.donorOrg)은 읽지 않는다.
export function useReceivingOrg(): [string | null, (id: string | null) => void] {
  const [id, setId] = useState<string | null>(() => {
    const saved = localStorage.getItem(KEY);
    if (saved && !isUuid(saved)) {
      localStorage.removeItem(KEY);
      return null;
    }
    return saved;
  });
  const set = useCallback((next: string | null) => {
    setId(next);
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  }, []);
  return [id, set];
}
