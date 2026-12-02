import { fetchReferences } from '../../api/staffFlows';
import { useResource } from './useResource';

// 로그인 정보로 서버가 정한 현재 기관
export function useCurrentOrg() {
  return useResource(async () => (await fetchReferences()).currentOrg, []);
}
