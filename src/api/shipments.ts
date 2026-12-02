import { command, queryStaff } from './staffFlows';
import { shipment as shipmentParser, shipmentList } from './staffDto';
import type { Row } from './flows';
import type { Shipment, ShipmentStatus } from './types';

export async function listShipments(filter: { status?: ShipmentStatus } = {}): Promise<Shipment[]> {
  const rows = await queryStaff('shipments', filter.status ? { status: filter.status } : {}, shipmentList);
  return [...rows].sort((a, b) => Date.parse(b.scheduledAt) - Date.parse(a.scheduledAt));
}

// 운송 단계를 한 칸 앞으로 옮긴다. 인계 완료(in_transit→delivered, 또는 이미 delivered인데 배정이 아직 planned)에서만 실제 수량을 보낸다.
export async function advanceShipment(s: Shipment, note: string, actualQuantity?: number): Promise<Shipment> {
  const finishing = s.status === 'in_transit' || s.status === 'delivered';
  const text = note.trim();
  const payload: Row = { shipmentId: s.id, expectedStatus: s.status, note: text || null };
  if (finishing) {
    if (actualQuantity === undefined || !Number.isInteger(actualQuantity) || actualQuantity < 1 || actualQuantity > s.quantity) {
      throw new Error(`인계 수량은 1~${s.quantity} 사이의 정수예요.`);
    }
    if (actualQuantity !== s.quantity && !text) throw new Error('계획과 다르면 차이 사유를 입력해 주세요.');
    payload.actualQuantity = actualQuantity;
  }
  return command('shipment_advance', payload, shipmentParser);
}
