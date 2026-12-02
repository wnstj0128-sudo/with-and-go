import { useCallback, useState } from 'react';
import { isUuid } from '../../api/staffDto';

const KEY = 'nanum.donorOrg';

// 대리 등록할 기부 업체를 이 기기에 기억해 다음부터 다시 고르지 않게 한다. 편의용일 뿐 권한에는 쓰지 않는다.
// 예전 샘플 ID(org-*)처럼 UUID가 아닌 값은 지우고 다시 고르게 한다.
export function useDonorOrg(): [string | null, (id: string | null) => void] {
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
