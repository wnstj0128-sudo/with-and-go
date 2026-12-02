import { useState } from 'react';
import { listDonations, receiveStock, recordDistribution } from '../api/donations';
import { programsOfOrg } from '../api/programs';
import { advanceShipment, listShipments } from '../api/shipments';
import { fetchReferences } from '../api/staffFlows';
import type { References } from '../api/staffFlows';
import { remainingOf } from '../api/types';
import type { Allocation, Donation, Shipment } from '../api/types';
import { Chips } from '../components/common/Chips';
import { fmtToday } from '../components/common/format';
import { PageHeader } from '../components/common/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../components/common/states';
import { useResource } from '../components/common/useResource';
import { useOnDataChanged } from '../components/common/donationSignal';
import { DistributeTaskCard } from '../components/field/DistributeTaskCard';
import { ShipTaskCard } from '../components/field/ShipTaskCard';
import { StoreTaskCard } from '../components/field/StoreTaskCard';

interface StoreTask {
  d: Donation;
  a: Allocation;
}
interface ShipTask {
  d: Donation;
  a: Allocation;
  s: Shipment;
}
interface GiveTask {
  d: Donation;
  a: Allocation;
}

type Filter = 'all' | 'store' | 'ship' | 'give';

// 물량을 가진 기관: 창고에 보관한 것은 그 창고를 가진 기관, 운송으로 넘긴 것은 받은 기관이 이용자에게 나눈다.
const sourceOrgOf = (refs: References, a: Allocation): string | null =>
  a.kind === 'store' ? (refs.warehouses.find((w) => w.zones.some((z) => z.id === a.zoneId))?.orgId ?? refs.currentOrg.id) : a.destinationOrgId;

export function FieldTasksPage() {
  const { data, error, loading, reload, refresh } = useResource(async () => {
    const [refs, donations, shipments] = await Promise.all([
      fetchReferences(),
      listDonations({ status: ['accepted', 'in_progress', 'stored', 'completed'] }),
      listShipments(),
    ]);
    return { refs, donations, shipments };
  }, []);
  useOnDataChanged(() => { if (!loading) void refresh(); });
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const storeTasks: StoreTask[] = [];
  const shipTasks: ShipTask[] = [];
  const giveTasks: GiveTask[] = [];
  let unknownStock = 0;
  let missingShipment = 0;
  if (data) {
    for (const d of data.donations) {
      for (const a of d.allocations) {
        if (a.status === 'planned') {
          if (a.kind === 'store') storeTasks.push({ d, a });
          else if (a.kind === 'ship') {
            const s = data.shipments.find((x) => x.allocationId === a.id);
            if (s) shipTasks.push({ d, a, s });
            else missingShipment += 1;
          }
        } else if (a.kind !== 'market') {
          if (a.remainingQuantity === null) unknownStock += 1;
          else if (remainingOf(a) > 0) giveTasks.push({ d, a });
        }
      }
    }
  }
  const showStore = filter === 'all' || filter === 'store';
  const showShip = filter === 'all' || filter === 'ship';
  const showGive = filter === 'all' || filter === 'give';
  const total = storeTasks.length + shipTasks.length + giveTasks.length;

  // 저장은 명령 한 번으로 끝나고, 서버가 예약·재고·배정 완료를 함께 처리한다. 저장 뒤에는 화면만 다시 읽는다.
  async function finishStore(t: StoreTask, quantity: number, note: string) {
    await receiveStock(t.d.id, t.a.id, quantity, note);
    setNotice(`${t.d.itemName} ${quantity}${t.d.unit} 입고를 기록했어요.`);
    reload();
  }

  async function advance(t: ShipTask, note: string, quantity: number) {
    const finishing = t.s.status === 'in_transit' || t.s.status === 'delivered';
    await advanceShipment(t.s, note, finishing ? quantity : undefined);
    setNotice(finishing ? `${t.d.itemName} 인계를 기록했어요.` : `${t.d.itemName} 운송 단계를 기록했어요.`);
    reload();
  }

  async function give(t: GiveTask, input: { programId: string; quantity: number; recipients: number }) {
    await recordDistribution(t.d.id, { allocationId: t.a.id, ...input });
    setNotice(`전달을 기록했어요. ${t.d.itemName} ${input.quantity}${t.d.unit} · ${input.recipients}명`);
    reload();
  }

  return (
    <>
      <PageHeader title="오늘 할 일" subtitle={data ? `${fmtToday()} · ${data.refs.currentUser.name}` : fmtToday()} />
      {error && <ErrorState message={`작업을 불러오지 못했어요. ${error}`} onRetry={reload} />}
      {loading && !data && <Skeleton rows={3} />}
      {data && (
        <div className="flex flex-col gap-4">
          <Chips
            label="작업 종류"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: '전체', count: total },
              { value: 'store', label: '입고', count: storeTasks.length },
              { value: 'ship', label: '운송', count: shipTasks.length },
              { value: 'give', label: '전달', count: giveTasks.length },
            ]}
          />
          <p aria-live="polite" className="min-h-5 text-sm text-fx-success">
            {notice}
          </p>
          {unknownStock > 0 && (
            <p className="text-sm text-fx-warning">재고 잔량을 확인할 수 없는 입고 {unknownStock}건은 전달 작업에서 빠져 있어요.</p>
          )}
          {missingShipment > 0 && (
            <p className="text-sm text-fx-warning">운송 정보가 연결되지 않은 배정 {missingShipment}건은 운송 작업에서 빠져 있어요.</p>
          )}
          {total === 0 && <EmptyState title="처리할 작업이 없어요" hint="관리자가 기부를 배정하면 입고·운송·전달 작업이 여기에 나타나요." />}
          <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
            {showStore && storeTasks.map((t) => <StoreTaskCard key={t.a.id} donation={t.d} allocation={t.a} onDone={(q, n) => finishStore(t, q, n)} />)}
            {showShip && shipTasks.map((t) => <ShipTaskCard key={t.s.id} shipment={t.s} onAdvance={(n, q) => advance(t, n, q)} />)}
            {showGive &&
              giveTasks.map((t) => (
                <DistributeTaskCard
                  key={`${t.a.id}-${remainingOf(t.a)}`}
                  donation={t.d}
                  allocation={t.a}
                  programs={programsOfOrg(data.refs, sourceOrgOf(data.refs, t.a))}
                  onGive={(input) => give(t, input)}
                />
              ))}
          </div>
        </div>
      )}
    </>
  );
}
