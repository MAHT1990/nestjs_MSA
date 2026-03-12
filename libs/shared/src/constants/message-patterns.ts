// TCP 마이크로서비스 메시지 패턴 상수
// api-gateway의 ClientProxy.send() 호출 시 첫 번째 인자로 사용한다.
// 각 마이크로서비스의 @MessagePattern() 데코레이터와 동일한 값을 사용해야 한다.

export const USER_PATTERNS = {
  FIND_ALL: 'user.findAll',
  FIND_ONE: 'user.findOne',
  CREATE: 'user.create',
  UPDATE: 'user.update',
  DELETE: 'user.delete',
  /** 로그인 시 이메일+비밀번호 자격증명 검증 */
  VALIDATE: 'user.validate',
} as const;

export const PRODUCT_PATTERNS = {
  FIND_ALL: 'product.findAll',
  FIND_ONE: 'product.findOne',
  CREATE: 'product.create',
  UPDATE: 'product.update',
  DELETE: 'product.delete',
  /** Order Service → Product Service 재고 확인 (동기 TCP) */
  CHECK_STOCK: 'product.checkStock',
  /** 재고 차감 (order.created 이벤트 처리 후 내부 호출) */
  DEDUCT_STOCK: 'product.deductStock',
} as const;

export const ORDER_PATTERNS = {
  FIND_ALL: 'order.findAll',
  FIND_ONE: 'order.findOne',
  CREATE: 'order.create',
  UPDATE: 'order.update',
  DELETE: 'order.delete',
  /** userId로 해당 사용자의 주문 목록 조회 */
  FIND_BY_USER: 'order.findByUser',
} as const;

// Redis Pub/Sub 이벤트 패턴 상수
// ClientProxy.emit() 및 @EventPattern() 데코레이터에 사용한다.
export const EVENT_PATTERNS = {
  /** 주문 생성 완료 이벤트 → Product Service가 구독하여 재고 차감 */
  ORDER_CREATED: 'order.created',
  /** 재고 부족 이벤트 → Order Service가 구독하여 주문 취소 처리 */
  STOCK_INSUFFICIENT: 'stock.insufficient',
} as const;
