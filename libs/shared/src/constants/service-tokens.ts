// NestJS DI 컨테이너에서 사용하는 마이크로서비스 클라이언트 토큰

export const SERVICE_TOKENS = {
  USER_SERVICE: 'USER_SERVICE',
  PRODUCT_SERVICE: 'PRODUCT_SERVICE',
  ORDER_SERVICE: 'ORDER_SERVICE',
} as const;
