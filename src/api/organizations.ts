import type { References } from './staffDto';
import type { OrgType, Organization, Staff } from './types';

// 배정 대상 기관: 수혜 기관만 가능하고 물류(logistics)는 제외한다.
export const RECIPIENT_TYPES: OrgType[] = ['food_bank', 'welfare_center', 'meal_center', 'childcare', 'senior_center'];
// 장터에서 가져가는 기관: 수혜 기관에 물류(logistics)를 더한다.
export const CLAIM_TYPES: OrgType[] = [...RECIPIENT_TYPES, 'logistics'];

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'ko');

export const donorOrganizations = (refs: References): Organization[] =>
  refs.organizations.filter((o) => o.type === 'donor_company').sort(byName);

export const shipDestinations = (refs: References): Organization[] =>
  refs.organizations.filter((o) => RECIPIENT_TYPES.includes(o.type) && o.id !== refs.currentOrg.id).sort(byName);

export const claimOrganizations = (refs: References): Organization[] =>
  refs.organizations.filter((o) => CLAIM_TYPES.includes(o.type) && o.id !== refs.currentOrg.id).sort(byName);

// 배정 담당으로 고를 수 있는 직원: 우리 기관의 활성 운영·현장 직원. 선택한 직원 ID는 담당 대상일 뿐 인증 증거가 아니다.
export const assigneeStaff = (refs: References): Staff[] =>
  refs.staff.filter((s) => s.active && s.orgId === refs.currentOrg.id && (s.role === 'admin' || s.role === 'field_worker'));
