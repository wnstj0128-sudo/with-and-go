import type { References } from './staffDto';
import type { Partner, StorageType } from './types';

// 우리 기관이 물품을 보낼 수 있는 전달 기관. 보관 유형을 주면 그 유형의 주간 수용 지침이 0인 곳을 뺀다(미확인은 남긴다).
export function partnersFor(refs: References, storageType?: StorageType): Partner[] {
  return refs.partners.filter((p) => p.org.id !== refs.currentOrg.id && (!storageType || p.weeklyBoxes[storageType] !== 0));
}
