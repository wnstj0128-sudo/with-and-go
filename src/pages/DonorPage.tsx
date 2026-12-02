import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPersonalDonation, fetchDonorReferences } from '../api/donor';
import type { PersonalDonationInput } from '../api/donor';
import { fmtNum } from '../components/common/format';
import { notifyDonationCreated } from '../components/common/donationSignal';
import { Dialog } from '../components/common/Dialog';
import { PageHeader } from '../components/common/PageHeader';
import { ErrorState, Skeleton } from '../components/common/states';
import { btnGhost, card } from '../components/common/ui';
import { useReceivingOrg } from '../components/common/useReceivingOrg';
import { useResource } from '../components/common/useResource';
import { DonorForm } from '../components/donor/DonorForm';
import { OrgPicker } from '../components/donor/OrgPicker';

export function DonorPage() {
  const navigate = useNavigate();
  const [receivingOrgId, setReceivingOrgId] = useReceivingOrg();
  const [q, setQ] = useState('');
  const [changing, setChanging] = useState(false);
  const refs = useResource(() => fetchDonorReferences(), []);

  const loaded = refs.data;
  const orgs = loaded?.recipientOrganizations ?? null;
  const selectedReceivingOrg = useMemo(() => orgs?.find((o) => o.id === receivingOrgId) ?? null, [orgs, receivingOrgId]);
  // 기기에 기억해 둔 기관이 지금 기부를 받는 기관 목록에 없으면 지우고 다시 고르게 한다.
  useEffect(() => {
    if (orgs && receivingOrgId && !selectedReceivingOrg) setReceivingOrgId(null);
  }, [orgs, receivingOrgId, selectedReceivingOrg, setReceivingOrgId]);

  const needle = q.trim().toLowerCase();
  const shown = orgs ? orgs.filter((o) => !needle || `${o.name} ${o.address}`.toLowerCase().includes(needle)) : null;

  async function submit(input: PersonalDonationInput) {
    const r = await createPersonalDonation(input);
    notifyDonationCreated();
    navigate('/donor/mine', {
      state: { created: { id: r.id, code: r.code, orgName: r.receivingOrgName, summary: `${input.itemName} ${fmtNum(input.quantity)}${input.unit}` } },
    });
  }

  function pickOrg(id: string) {
    setReceivingOrgId(id);
    setChanging(false);
    setQ('');
  }

  if (!receivingOrgId || (orgs && !selectedReceivingOrg)) {
    return (
      <>
        <PageHeader title="어느 기관에 기부하시겠어요?" subtitle="기부할 물품을 전달할 기관을 선택해 주세요." />
        <OrgPicker
          orgs={shown}
          totalCount={orgs?.length}
          loading={refs.loading}
          error={refs.error}
          q={q}
          onQ={setQ}
          onRetry={refs.reload}
          onPick={pickOrg}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="기부 접수" subtitle="기부할 물품과 수량, 수거 가능한 시간을 입력하세요." />
      {refs.error && (
        <div className="flex flex-col gap-3">
          <ErrorState message={`기부 정보를 불러오지 못했어요. ${refs.error}`} onRetry={refs.reload} />
          <button type="button" className={btnGhost} onClick={() => setReceivingOrgId(null)}>
            다른 기관 선택
          </button>
        </div>
      )}
      {refs.loading && !loaded && <Skeleton rows={3} />}
      {loaded && selectedReceivingOrg && (
        <div className="flex flex-col gap-4">
          <div className={`${card} flex items-center gap-3 px-4 py-3`}>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-fx-text-muted">기부받을 기관</p>
              <p className="truncate font-medium">{selectedReceivingOrg.name}</p>
              <p className="truncate text-sm text-fx-text-muted">{selectedReceivingOrg.address}</p>
            </div>
            <button type="button" className={btnGhost} onClick={() => setChanging(true)}>
              변경
            </button>
          </div>
          <DonorForm recipient={selectedReceivingOrg} donor={loaded.currentDonor} products={loaded.products} onSubmit={submit} />
          <Dialog open={changing} onClose={() => setChanging(false)} title="기부받을 기관 변경">
            <OrgPicker
              orgs={shown}
              totalCount={orgs?.length}
              selectedId={receivingOrgId}
              loading={false}
              error={null}
              q={q}
              onQ={setQ}
              onRetry={refs.reload}
              onPick={pickOrg}
            />
          </Dialog>
        </div>
      )}
    </>
  );
}
