export type ColType = 'uuid' | 'text' | 'int' | 'bool' | 'date' | 'timestamptz' | 'enum' | 'json';

export interface Column {
  name: string;
  label: string;
  type: ColType;
  pk?: boolean;
  ref?: string;
  nullable?: boolean;
  unique?: boolean;
  default?: string;
  values?: string[];
}

export interface Table {
  name: string;
  label: string;
  columns: Column[];
  uniques?: string[][];
}

const pk = (name: string, label: string): Column => ({ name, label, type: 'uuid', pk: true });
const fk = (name: string, ref: string, label: string, nullable = false): Column => ({ name, label, type: 'uuid', ref, nullable });
const col = (name: string, label: string, type: ColType, extra: Partial<Column> = {}): Column => ({ name, label, type, ...extra });
const created = col('created_at', '등록 시각', 'timestamptz', { default: 'now()' });
const STORAGE = ['ambient', 'cold', 'frozen'];
const SHIP = ['scheduled', 'picked_up', 'in_transit', 'delivered'];

// 참조되는 테이블이 먼저 오도록 정렬 (DDL 실행 순서)
export const TABLES: Table[] = [
  {
    name: 'organization', label: '기관 (기부 기업·수혜 기관 공통)',
    columns: [
      pk('org_id', '기관 ID'),
      col('name', '기관명', 'text', { unique: true }),
      col('org_type', '기관 유형', 'enum', { values: ['donor_company', 'food_bank', 'welfare_center', 'meal_center', 'logistics', 'childcare', 'senior_center'] }),
      col('address', '주소', 'text'),
      col('contact_name', '담당자 이름', 'text'),
      col('contact_phone', '담당자 전화', 'text'),
      col('contact_email', '담당자 이메일', 'text', { nullable: true }),
      created,
    ],
  },
  {
    name: 'product', label: '품목',
    columns: [
      pk('product_id', '품목 ID'),
      col('name', '품목명', 'text', { unique: true }),
      col('category', '분류', 'text'),
      col('storage_type', '보관 유형', 'enum', { values: STORAGE }),
      col('unit', '기준 단위', 'text'),
      col('per_box', '박스당 수량', 'int'),
    ],
  },
  {
    name: 'app_user', label: '사용자',
    columns: [
      pk('user_id', '사용자 ID'),
      fk('org_id', 'organization.org_id', '소속 기관'),
      col('name', '이름', 'text'),
      col('phone', '전화번호', 'text'),
      col('email', '이메일', 'text', { nullable: true }),
      col('role', '역할', 'enum', { values: ['admin', 'field_worker', 'driver', 'partner'] }),
      col('active', '활성 여부', 'bool', { default: 'true' }),
      created,
    ],
  },
  {
    name: 'recipient_program', label: '나눔 사업(받는 집단)',
    columns: [
      pk('program_id', '사업 ID'),
      fk('org_id', 'organization.org_id', '운영 기관'),
      col('name', '사업명', 'text'),
      col('recipient_group', '대상 집단', 'text'),
    ],
  },
  {
    name: 'partner_intake', label: '전달 기관 주간 수용량',
    columns: [
      pk('intake_id', '수용량 ID'),
      fk('org_id', 'organization.org_id', '전달 기관'),
      col('storage_type', '보관 유형', 'enum', { values: STORAGE }),
      col('weekly_boxes', '주간 수용 지침(박스). 행이 없으면 미확인, 0은 받을 수 없음. 확정 수령량·잔여가 아님', 'int'),
      col('updated_at', '최근 갱신', 'timestamptz', { default: 'now()' }),
    ],
    uniques: [['org_id', 'storage_type']],
  },
  {
    name: 'warehouse', label: '창고',
    columns: [
      pk('warehouse_id', '창고 ID'),
      fk('org_id', 'organization.org_id', '운영 기관'),
      col('name', '창고명', 'text'),
      col('address', '주소', 'text'),
      col('manager_name', '담당자 이름', 'text'),
      col('manager_role', '담당자 직책', 'text'),
      col('manager_phone', '담당자 전화', 'text'),
      col('manager_email', '담당자 이메일', 'text', { nullable: true }),
      col('open_hours', '운영 시간', 'text'),
      created,
    ],
  },
  {
    name: 'storage_zone', label: '보관 구역',
    columns: [
      pk('zone_id', '구역 ID'),
      fk('warehouse_id', 'warehouse.warehouse_id', '창고'),
      col('storage_type', '보관 유형', 'enum', { values: STORAGE }),
      col('capacity_boxes', '총용량(박스)', 'int'),
      col('used_boxes', '적재량(박스)', 'int', { default: '0' }),
      col('reserved_boxes', '예약량(박스)', 'int', { default: '0' }),
      col('temp_range', '유지 온도', 'text'),
      col('updated_by', '최근 갱신자', 'text', { nullable: true }),
      col('updated_at', '최근 갱신', 'timestamptz', { default: 'now()' }),
    ],
    uniques: [['warehouse_id', 'storage_type']],
  },
  {
    name: 'vehicle', label: '차량',
    columns: [
      pk('vehicle_id', '차량 ID'),
      fk('org_id', 'organization.org_id', '소유 기관'),
      col('plate_no', '차량 번호', 'text', { unique: true }),
      col('label', '차량 종류', 'text'),
      col('supports_ambient', '상온 운송', 'bool', { default: 'true' }),
      col('supports_cold', '냉장 운송', 'bool', { default: 'false' }),
      col('supports_frozen', '냉동 운송', 'bool', { default: 'false' }),
      col('capacity_boxes', '적재 한도(박스)', 'int'),
      fk('driver_user_id', 'app_user.user_id', '운전 담당자', true),
    ],
  },
  {
    name: 'donation', label: '기부 접수',
    columns: [
      pk('donation_id', '기부 ID'),
      col('code', '접수번호(접수일 YYMMDD-순번)', 'text', { unique: true }),
      fk('donor_org_id', 'organization.org_id', '기부 기관'),
      fk('product_id', 'product.product_id', '품목', true),
      col('item_name', '품목명', 'text'),
      col('category', '분류', 'text'),
      col('storage_type', '보관 유형', 'enum', { values: STORAGE }),
      col('quantity', '수량', 'int'),
      col('unit', '단위', 'text'),
      col('per_box', '박스당 수량', 'int'),
      col('expiry_date', '소비기한', 'date'),
      col('pickup_address', '수거 장소', 'text'),
      col('pickup_from', '수거 시작', 'timestamptz'),
      col('pickup_to', '수거 종료', 'timestamptz'),
      col('memo', '메모', 'text', { nullable: true }),
      col('status', '상태', 'enum', { values: ['received', 'accepted', 'in_progress', 'stored', 'completed', 'market', 'claimed', 'rejected'], default: "'received'" }),
      col('reject_reason', '반려 사유', 'text', { nullable: true }),
      col('ai_summary', 'AI 검토 의견', 'text', { nullable: true }),
      col('ai_summary_state', 'AI 의견 생성 상태', 'enum', { values: ['pending', 'ready', 'failed'], default: "'pending'" }),
      col('ai_summary_source', 'AI 의견 출처', 'enum', { values: ['sample', 'flow'], default: "'flow'" }),
      col('ai_recommendation', 'AI 추천 결정', 'enum', { values: ['accept', 'hold', 'reject', 'market'], nullable: true }),
      created,
      col('updated_at', '수정 시각', 'timestamptz', { default: 'now()' }),
    ],
  },
  {
    name: 'donation_allocation', label: '배정(보관/운송/장터)',
    columns: [
      pk('allocation_id', '배정 ID'),
      fk('donation_id', 'donation.donation_id', '기부'),
      col('kind', '구분', 'enum', { values: ['store', 'ship', 'market'] }),
      fk('zone_id', 'storage_zone.zone_id', '보관 구역(보관일 때)', true),
      fk('destination_org_id', 'organization.org_id', '도착 기관(운송일 때, 물류 기관 제외)', true),
      col('quantity', '배정 수량', 'int'),
      col('boxes', '박스 수', 'int'),
      col('actual_quantity', '실제 수량', 'int', { nullable: true }),
      col('status', '상태', 'enum', { values: ['planned', 'done'], default: "'planned'" }),
      fk('assignee_user_id', 'app_user.user_id', '담당 실무자', true),
      col('note', '차이 사유', 'text', { nullable: true }),
      col('done_at', '완료 시각', 'timestamptz', { nullable: true }),
      created,
    ],
  },
  {
    name: 'inventory_lot', label: '재고 로트(현재 잔량)',
    columns: [
      pk('lot_id', '로트 ID'),
      fk('zone_id', 'storage_zone.zone_id', '보관 구역'),
      fk('donation_id', 'donation.donation_id', '기부'),
      fk('allocation_id', 'donation_allocation.allocation_id', '배정'),
      col('quantity', '현재 실제 품목 잔량(0이면 소진)', 'int'),
      col('expiry_date', '소비기한', 'date'),
      created,
    ],
  },
  {
    name: 'stock_adjustment', label: '수량 조정 이력',
    columns: [
      pk('adjustment_id', '조정 ID'),
      fk('zone_id', 'storage_zone.zone_id', '보관 구역'),
      col('kind', '유형(audit 공간 실사 · loss 폐기·손실)', 'enum', { values: ['audit', 'loss'] }),
      col('before_boxes', '조정 전(박스)', 'int'),
      col('after_boxes', '조정 후(박스)', 'int'),
      col('reason', '사유', 'text'),
      fk('user_id', 'app_user.user_id', '처리자'),
      created,
    ],
  },
  {
    name: 'shipment', label: '운송',
    columns: [
      pk('shipment_id', '운송 ID'),
      fk('donation_id', 'donation.donation_id', '기부'),
      fk('allocation_id', 'donation_allocation.allocation_id', '배정'),
      fk('vehicle_id', 'vehicle.vehicle_id', '차량'),
      col('from_address', '출발지', 'text'),
      col('to_name', '도착지', 'text'),
      col('status', '상태', 'enum', { values: SHIP, default: "'scheduled'" }),
      col('scheduled_at', '예정 시각', 'timestamptz'),
      created,
    ],
  },
  {
    name: 'shipment_event', label: '운송 추적 이벤트',
    columns: [
      pk('event_id', '이벤트 ID'),
      fk('shipment_id', 'shipment.shipment_id', '운송'),
      col('status', '변경된 상태', 'enum', { values: SHIP }),
      col('note', '메모', 'text', { nullable: true }),
      fk('user_id', 'app_user.user_id', '처리자', true),
      col('occurred_at', '발생 시각', 'timestamptz', { default: 'now()' }),
    ],
  },
  {
    name: 'market_listing', label: '장터 게시물',
    columns: [
      pk('listing_id', '게시물 ID'),
      fk('posted_by_org_id', 'organization.org_id', '게시한 기관'),
      fk('donation_id', 'donation.donation_id', '기부'),
      fk('allocation_id', 'donation_allocation.allocation_id', '배정(일부 수량일 때)', true),
      col('quantity', '게시 수량', 'int'),
      col('reason', '장터 등록 사유', 'text'),
      col('status', '상태', 'enum', { values: ['open', 'claimed', 'withdrawn'], default: "'open'" }),
      fk('claimed_org_id', 'organization.org_id', '가져간 기관(물류 기관도 가능)', true),
      col('posted_at', '등록 시각', 'timestamptz', { default: 'now()' }),
      col('claimed_at', '양도 시각', 'timestamptz', { nullable: true }),
    ],
  },
  {
    name: 'distribution', label: '전달 기록(인원 수만 집계)',
    columns: [
      pk('distribution_id', '전달 ID'),
      fk('donation_id', 'donation.donation_id', '기부'),
      fk('allocation_id', 'donation_allocation.allocation_id', '출처 배정'),
      fk('program_id', 'recipient_program.program_id', '나눔 사업'),
      col('recipients', '받은 인원(명)', 'int'),
      col('quantity', '전달 수량', 'int'),
      fk('user_id', 'app_user.user_id', '기록자', true),
      col('distributed_at', '전달 시각', 'timestamptz', { default: 'now()' }),
    ],
  },
  {
    // 저장 명령 계약(actor + action + requestId)에서 정리한 설계. 실제 테이블·컬럼 이름은 DB 함수 기준으로 확인이 필요하다.
    name: 'command_receipt', label: '저장 명령 영수증(중복 방지)',
    columns: [
      pk('receipt_id', '영수증 ID'),
      fk('user_id', 'app_user.user_id', '명령을 실행한 사용자(서버가 로그인에서 결정)'),
      col('action', '저장 명령', 'enum', {
        values: ['donation_create', 'allocation_confirm', 'market_publish', 'market_withdraw', 'market_claim', 'stock_receive', 'shipment_advance', 'distribution_record', 'stock_adjust'],
      }),
      col('request_id', '화면이 만든 요청 ID', 'uuid'),
      col('payload_hash', '요청 내용 해시(같은 ID에 다른 내용이면 409)', 'text'),
      col('result', '처음 처리한 결과(재시도 시 그대로 반환)', 'json'),
      created,
    ],
    uniques: [['user_id', 'action', 'request_id']],
  },
];

export interface ScreenSpec {
  id: string;
  path: string;
  name: string;
  audience: string;
  purpose: string;
  crud: Record<string, string>;
}

export const SCREENS: ScreenSpec[] = [
  { id: 'S01', path: '/', name: '현황', audience: '관리자', purpose: '확인 필요 항목, 접수·배정·처리·폐기 물량 흐름, 우리 창고 보관 유형별 여력', crud: { donation: 'R', storage_zone: 'R', shipment: 'R', stock_adjustment: 'R' } },
  { id: 'S02', path: '/donations', name: '기부 접수 목록', audience: '관리자', purpose: '상태 그룹·보관 유형·검색으로 접수 건 조회', crud: { donation: 'R', donation_allocation: 'R' } },
  { id: 'S03', path: '/donations/:id', name: '기부 상세·배정', audience: '관리자', purpose: 'AI 검토 의견 확인, 담당 직원·보관 구역·수혜 기관·차량·예정 시각을 정해 배정 확정, 남은 수량 장터 올리기, 반려', crud: { donation: 'RU', organization: 'R', app_user: 'R', donation_allocation: 'CR', storage_zone: 'RU', vehicle: 'R', shipment: 'C', shipment_event: 'C', market_listing: 'CU' } },
  { id: 'S04', path: '/items', name: '물품 목록', audience: '관리자', purpose: '소비기한 임박 순 정렬과 보관 유형별 조회, 현재 재고와 접수 수량을 구분해 표시(확인되지 않은 재고는 미확인)', crud: { donation: 'R', donation_allocation: 'R', inventory_lot: 'R' } },
  { id: 'S05', path: '/warehouses', name: '창고·인프라', audience: '관리자', purpose: '우리 기관 창고의 보관 유형별 수용 능력, 전달 가능 기관의 이번 주 수용 지침, 차량·운전 담당자·실무자 연락처', crud: { warehouse: 'R', storage_zone: 'R', vehicle: 'R', app_user: 'R', organization: 'R', recipient_program: 'R', partner_intake: 'R' } },
  { id: 'S06', path: '/shipments', name: '운송 추적', audience: '관리자', purpose: '운송 상태 타임라인, 차량·기사 연락처', crud: { shipment: 'R', shipment_event: 'R', vehicle: 'R' } },
  { id: 'S07', path: '/market', name: '장터', audience: '플랫폼 참여 기관', purpose: '올라온 기부 조회, 등록된 기관으로 가져가기', crud: { market_listing: 'RU', organization: 'R', donation_allocation: 'U', donation: 'U' } },
  { id: 'S08', path: '/field', name: '오늘 할 일', audience: '현장 실무자(모바일·태블릿)', purpose: '입고 완료·운송 단계·전달 기록. 실제 수량이 계획과 다르면 사유 입력', crud: { donation_allocation: 'RU', donation: 'U', storage_zone: 'U', inventory_lot: 'CRU', shipment: 'RU', shipment_event: 'C', recipient_program: 'R', distribution: 'C' } },
  { id: 'S09', path: '/field/stock', name: '수량 업데이트', audience: '현장 실무자(모바일·태블릿)', purpose: '구역별 공간 실사 보정과, 재고 로트를 골라 기록하는 폐기·손실', crud: { storage_zone: 'RU', inventory_lot: 'RU', stock_adjustment: 'CR' } },
  { id: 'S10', path: '/donor', name: '기부 접수', audience: '기부자·실무자 대리 등록(모바일·태블릿)', purpose: '등록된 기부 기업을 골라 대신 접수하고, 품목 선택으로 간편 입력', crud: { organization: 'R', product: 'R', donation: 'C' } },
  { id: 'S11', path: '/donor/mine', name: '내 기부', audience: '기부자·실무자 대리 등록(모바일·태블릿)', purpose: '선택한 기부 기업의 접수 진행과 받는 분께 실제로 전달된 현황 조회', crud: { donation: 'R', donation_allocation: 'R', distribution: 'R' } },
  { id: 'S12', path: '/design', name: 'ERD·화면설계·SQL', audience: '기획·개발', purpose: '데이터 모델 확인과 SQL 생성', crud: {} },
];

export const ROLE_FLOW = ['기부자 접수', '관리자 확인·배정', '실무자 처리', '보관 또는 운송', '받는 분께 전달', '(대안) 장터 양도'];

// 연결된 플로우: 조회는 /sql-query {action, payload}, 저장은 /sql-save {action, payload}.
// 사용자·기관은 서버가 로그인 정보로 정하며 요청에 담지 않는다.
export const AUTOMATIONS = [
  { trigger: '기부 접수 등록', flow: '/sql-save · donation_create', effect: 'donation INSERT (상태 received, AI 의견 pending). 접수번호는 서버가 만들고 AI는 자동으로 실행하지 않음' },
  { trigger: '배정 확정', flow: '/sql-save · allocation_confirm', effect: 'donation_allocation 여러 건 INSERT와 함께 보관은 storage_zone 예약, 운송은 shipment·shipment_event(scheduled) 생성, 일부 장터는 market_listing INSERT, donation.status 갱신을 한 번에 처리. 보관은 구역 온도 일치, 운송은 물류 기관을 뺀 수혜 기관·차량·예정 시각 필수, 배정 합계는 원수량 이하' },
  { trigger: '입고 완료', flow: '/sql-save · stock_receive', effect: 'donation_allocation 완료와 실제 수량 기록, 예약 → 적재 전환, inventory_lot INSERT. 계획과 다르면 사유 필수' },
  { trigger: '운송 단계 기록', flow: '/sql-save · shipment_advance', effect: 'shipment.status 전진과 shipment_event INSERT. 인계 완료 때 실제 수량을 기록하고 배정 완료·donation.status 갱신' },
  { trigger: '전달 기록', flow: '/sql-save · distribution_record', effect: 'distribution INSERT와 inventory_lot 수량·구역 적재량 차감. 실제 남은 수량 안에서만 가능' },
  { trigger: '장터 게시', flow: '/sql-save · market_publish', effect: '전량이 접수 상태이고 배정이 없을 때 market_listing INSERT' },
  { trigger: '장터 게시 철회', flow: '/sql-save · market_withdraw', effect: 'market_listing.status = withdrawn (전량 장터·내 기관 게시·open일 때만)' },
  { trigger: '장터 가져가기', flow: '/sql-save · market_claim', effect: 'market_listing 양도 처리(가져간 기관·시각)와 연관 배정 완료·donation.status 갱신. 운영 기관 자신의 게시물을 다른 기관 대신 가져올 수 없음' },
  { trigger: '공간 실사·폐기', flow: '/sql-save · stock_adjust', effect: 'audit은 storage_zone.used_boxes 보정, loss는 고른 재고 로트 수량 차감. 둘 다 stock_adjustment INSERT' },
  { trigger: 'AI 의견 실행 (사람이 버튼을 눌렀을 때만)', flow: '/aireview → /airesult', effect: 'donation.ai_summary·ai_recommendation·ai_summary_state 갱신. 화면 진입이나 새로고침에서는 실행하지 않음' },
  { trigger: '기부 반려', flow: '/dona-reject', effect: '접수 상태의 donation.status = rejected와 reject_reason 저장' },
  { trigger: '모든 저장 명령', flow: '/sql-save · requestId', effect: '같은 트랜잭션에서 command_receipt INSERT. 같은 요청을 다시 보내면 처음 결과를 돌려주고, 같은 ID에 다른 내용이면 409' },
];
