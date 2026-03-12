// TCP 메시지 패턴 상수 타입 정의
// 실제 값은 constants/message-patterns.ts 에서 관리한다.

export type UserMessagePattern = keyof typeof import('../constants/message-patterns')['USER_PATTERNS'];
export type ProductMessagePattern = keyof typeof import('../constants/message-patterns')['PRODUCT_PATTERNS'];
export type OrderMessagePattern = keyof typeof import('../constants/message-patterns')['ORDER_PATTERNS'];
