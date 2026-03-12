# 서비스 간 통신 컨벤션

## 개요

이 프로젝트는 두 가지 서비스 간 통신 방식을 사용한다.
- **동기 (TCP Request-Response)**: `ClientProxy.send()` → `@MessagePattern()`
- **비동기 (Redis Pub-Sub)**: `ClientProxy.emit()` → `@EventPattern()`

## 구조

```
통신 경로:
┌──────────────┐  TCP send()   ┌──────────────┐
│ API Gateway  │──────────────▶│ User Service │
│              │               │ Product Svc  │
│              │               │ Order Service│
└──────────────┘               └──────────────┘

┌──────────────┐  TCP send()   ┌──────────────┐
│ Order Service│──────────────▶│Product Service│
└──────┬───────┘               └──────▲───────┘
       │                              │
       │  Redis emit()    ┌───────┐   │ @EventPattern
       └─────────────────▶│ Redis │───┘
                          └───────┘
```

**관련 파일:**
- `libs/shared/src/constants/message-patterns.ts` — 패턴 상수 정의
- `libs/shared/src/constants/service-tokens.ts` — DI 토큰 정의

## 사용 패턴

### 동기 통신 (TCP Request-Response)

**발신 측 (Gateway/Order Service):**

```typescript
// ClientProxy.send(pattern, payload) → Observable<ServiceResponse<T>>
const response = await firstValueFrom<ServiceResponse<ProductResponseDto>>(
  this.productClient.send(PRODUCT_PATTERNS.FIND_ONE, { id: productId }),
);
```

**수신 측 (Microservice):**

```typescript
@MessagePattern(PRODUCT_PATTERNS.FIND_ONE)
async findOne(@Payload() payload: { id: number }): Promise<ServiceResponse<ProductResponseDto>> {
  try {
    const data = await this.productsService.findOne(payload.id);
    return { success: true, data };
  } catch (error) {
    return { success: false, error: error.message, statusCode: 404 };
  }
}
```

### 비동기 통신 (Redis Pub-Sub)

**발행 측 (Order Service):**

```typescript
// ClientProxy.emit(pattern, payload) — fire-and-forget, 응답 없음
this.redisClient.emit(EVENT_PATTERNS.ORDER_CREATED, {
  orderId: savedOrder.id,
  userId: savedOrder.userId,
  items: orderItemsData,
});
```

**구독 측 (Product Service):**

```typescript
@EventPattern(EVENT_PATTERNS.ORDER_CREATED)
async handleOrderCreated(@Payload() event: OrderCreatedEventDto): Promise<void> {
  // 재고 차감 로직 — 반환값 없음 (fire-and-forget)
  await this.productsService.deductStockForOrder(event);
}
```

### 주문 생성 시나리오 (동기+비동기 복합)

```
Client → POST /orders (JWT)
  │
  ▼
API Gateway → JwtAuthGuard → OrdersController
  │
  ▼ TCP send(ORDER_PATTERNS.CREATE)
Order Service
  │
  ├─▶ TCP send(PRODUCT_PATTERNS.CHECK_STOCK)  → Product Service (재고 확인)
  ├─▶ TCP send(PRODUCT_PATTERNS.FIND_ONE)     → Product Service (단가/이름 조회)
  ├─▶ DB 저장 (orders.db)
  └─▶ Redis emit(ORDER_CREATED)               → Product Service (재고 차감, 비동기)
  │
  ▼
API Gateway ← ServiceResponse<OrderResponseDto>
  │
  ▼
Client ← 201 Created
```

### DI 토큰 분리 (TCP vs Redis)

Order Service는 Product Service에 TCP와 Redis 두 채널로 통신한다. 같은 서비스라도 Transport가 다르면 별도 토큰으로 등록해야 한다.

```typescript
// apps/order-service/src/orders/orders.module.ts
ClientsModule.register([
  {
    name: SERVICE_TOKENS.PRODUCT_SERVICE,  // TCP 동기 통신용
    transport: Transport.TCP,
    options: { host: PRODUCT_SERVICE_HOST, port: PRODUCT_SERVICE_PORT },
  },
  {
    name: 'REDIS_EVENT_BUS',              // Redis 비동기 이벤트용
    transport: Transport.REDIS,
    options: { host: REDIS_HOST, port: REDIS_PORT },
  },
])
```

## 메시지 패턴 상수 목록

| 상수 | 값 | 용도 |
|---|---|---|
| `USER_PATTERNS.CREATE` | `user.create` | 회원가입 |
| `USER_PATTERNS.VALIDATE` | `user.validate` | 로그인 자격증명 검증 |
| `USER_PATTERNS.FIND_ONE` | `user.findOne` | 사용자 조회 |
| `PRODUCT_PATTERNS.FIND_ALL` | `product.findAll` | 상품 목록 |
| `PRODUCT_PATTERNS.FIND_ONE` | `product.findOne` | 상품 상세 |
| `PRODUCT_PATTERNS.CREATE` | `product.create` | 상품 등록 |
| `PRODUCT_PATTERNS.CHECK_STOCK` | `product.checkStock` | 재고 확인 (동기) |
| `ORDER_PATTERNS.CREATE` | `order.create` | 주문 생성 |
| `ORDER_PATTERNS.FIND_BY_USER` | `order.findByUser` | 내 주문 목록 |
| `ORDER_PATTERNS.FIND_ONE` | `order.findOne` | 주문 상세 |
| `EVENT_PATTERNS.ORDER_CREATED` | `order.created` | 주문 생성 이벤트 (Redis) |

## 주의사항

1. **firstValueFrom 필수**: `ClientProxy.send()`는 Observable을 반환한다. 반드시 `firstValueFrom()`으로 변환하여 await해야 응답을 받는다.
2. **emit()은 fire-and-forget**: `ClientProxy.emit()`은 응답을 기다리지 않는다. 이벤트 처리 실패 시 별도 보상 트랜잭션(Saga)이 필요하다.
3. **패턴 상수 일치**: 발신(`send`/`emit`)과 수신(`@MessagePattern`/`@EventPattern`)에서 반드시 동일한 상수를 사용한다. 오타 시 메시지가 유실된다.
4. **TCP vs Redis 토큰 분리**: 같은 대상 서비스라도 Transport가 다르면 DI 토큰을 분리해야 한다 (`SERVICE_TOKENS.PRODUCT_SERVICE` vs `'REDIS_EVENT_BUS'`).
5. **Payload 직렬화**: TCP/Redis를 통해 전송되는 데이터는 JSON 직렬화/역직렬화된다. `Date` 타입은 문자열로 변환되므로 수신 측에서 재변환이 필요할 수 있다.
