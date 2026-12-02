import type { References } from './staffDto';
import type { Program } from './types';

// 물량을 가진 기관의 나눔 사업만 고를 수 있다.
export const programsOfOrg = (refs: References, orgId: string | null): Program[] =>
  orgId ? refs.programs.filter((p) => p.orgId === orgId) : [];
