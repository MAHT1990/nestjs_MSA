# MSA 아키텍처

## 개요

이 프로젝트는 **API Gateway + 3 마이크로서비스 + Redis** 구성의 NestJS 기반 마이크로서비스 아키텍처입니다. 학습 목적으로 설계되었으며, Database-per-Service 패턴과 TCP 동기 통신 + Redis 비동기 이벤트를 결합합니다.

- **API Gateway**: HTTP 진입점, JWT 인증, 마이크로서비스 프록시
- **User Service**: 사용자 CRUD, 비밀번호 해싱/검증
- **Product Service**: 상품 CRUD, 재고 관리, 이벤트 수신 (Hybrid)
- **Order Service**: 주문 생성, 서비스 간 통신 오케스트레이션

```
┌─────────────────────────────────────────────────────────────────┐
│  HTTP Request                                                    │
│  POST /orders  (Authorization: Bearer <token>)                   │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│  API Gateway (:3000)                                             │
│  - ValidationPipe (transform: true)                              │
│  - JwtAuthGuard → JwtStrategy.validate()                         │
│  - Swagger (api-docs)                                            │
└──────────────────────────┬──────────────────────────────────────┘
                           │ TCP (ClientProxy.send)
              ┌────────────┼────────────┐
              │            │            │
┌─────────────▼──┐ ┌──────▼─────┐ ┌────▼──────────┐
│ user-service   │ │order-service│ │product-service│
│ :3001 (TCP)    │ │:3003 (TCP) │ │:3002 (TCP)    │
│                │ │            │ │     + Redis   │
│ [SQLite]       │ │ [SQLite]   │ │ [SQLite]      │
│  users.db      │ │  orders.db │ │  products.db  │
└────────────────┘ └──────┬─────┘ └───────▲───────┘
                          │               │
                          │  TCP send     │
                          └───────────────┘
                          │
                   ┌──────▼──────┐
                   │    Redis    │
                   │   :6379     │
                   │  (Pub/Sub)  │
                   └──────┬──────┘
                          │ @EventPattern
                   ┌──────▼──────────┐
                   │ product-service  │
                   │ (event handler)  │
                   └─────────────────┘
```

> 각 구성요소의 상세 컨벤션은 [Guide 문서 인덱스](../INDEX.md)를 참조하세요.

---

## 프로젝트 구조 Overview

```
프로젝트 루트/
├── nest-cli.json                          # Monorepo 설정 (webpack: true)
├── tsconfig.json                          # 루트 TypeScript 설정 (@app/shared alias)
├── package.json                           # 전체 의존성 관리
├── Dockerfile                             # 멀티스테이지 빌드 (ARG APP_NAME)
├── docker-compose.yml                     # 5개 서비스 정의
├── Makefile                               # 편의 명령어
├── .env.example                           # 환경변수 템플릿
│
├── apps/
│   ├── api-gateway/src/                   # HTTP 진입점
│   │   ├── main.ts                        # NestFactory.create, Swagger, ValidationPipe
│   │   ├── app.module.ts                  # Auth, Users, Products, Orders, Health 모듈 등록
│   │   ├── auth/                          # JWT 인증 (Strategy, Guard, Service, Controller)
│   │   ├── users/                         # /users 프록시 (TCP → User Service)
│   │   ├── products/                      # /products 프록시 (TCP → Product Service)
│   │   ├── orders/                        # /orders 프록시 (TCP → Order Service)
│   │   └── health/                        # /health 헬스체크
│   │
│   ├── user-service/src/                  # 사용자 마이크로서비스
│   │   ├── main.ts                        # TCP Transport (:3001, 0.0.0.0)
│   │   ├── app.module.ts                  # TypeORM (users.db)
│   │   └── users/
│   │       ├── users.controller.ts        # @MessagePattern 핸들러
│   │       ├── users.service.ts           # CRUD + scrypt 해싱
│   │       └── entities/user.entity.ts    # User 엔티티
│   │
│   ├── product-service/src/               # 상품 마이크로서비스 (Hybrid)
│   │   ├── main.ts                        # TCP + Redis 동시 연결
│   │   ├── app.module.ts                  # TypeORM (products.db)
│   │   └── products/
│   │       ├── products.controller.ts     # @MessagePattern + @EventPattern
│   │       ├── products.service.ts        # CRUD + 재고 관리
│   │       ├── entities/product.entity.ts # Product 엔티티
│   │       └── seeds/product.seed.ts      # 샘플 데이터 시딩
│   │
│   └── order-service/src/                 # 주문 마이크로서비스
│       ├── main.ts                        # TCP Transport (:3003, 0.0.0.0)
│       ├── app.module.ts                  # TypeORM (orders.db)
│       └── orders/
│           ├── orders.controller.ts       # @MessagePattern 핸들러
│           ├── orders.service.ts          # 주문 생성 (TCP 재고확인 + Redis 이벤트)
│           └── entities/
│               ├── order.entity.ts        # Order (1:N OrderItem)
│               └── order-item.entity.ts   # OrderItem (스냅샷 필드)
│
└── libs/shared/src/                       # 공유 라이브러리 (@app/shared)
    ├── index.ts                           # 배럴 진입점
    ├── dto/                               # 공유 DTO (Create*, *Response, Pagination)
    ├── interfaces/                        # ServiceResponse<T>, JwtPayload
    └── constants/                         # MESSAGE_PATTERNS, SERVICE_TOKENS
```

---

## 요청 수명주기 (Request Lifecycle)

### `POST /orders` 전체 흐름 (서비스 간 통신 포함)

```
 1. HTTP 요청 도착 (API Gateway :3000)
    │
 2. ValidationPipe
    │  - transform: true (요청 body 타입 변환)
    │
 3. JwtAuthGuard → JwtStrategy.validate()
    │  - Bearer 토큰 검증
    │  - req.user = { sub: "1", email: "user@example.com" }
    │
 4. OrdersController.createOrder(@Body() dto, @Request() req)
    │  - userId = parseInt(req.user.sub, 10)
    │  - ClientProxy.send(ORDER_PATTERNS.CREATE, { ...dto, userId })
    │
 5. TCP 전송 → Order Service (:3003)
    │
 6. OrdersController (@MessagePattern 'order.create')
    │  → OrdersService.createOrder(data)
    │
 7. 재고 확인 (TCP → Product Service)
    │  - ClientProxy.send(PRODUCT_PATTERNS.CHECK_STOCK, items)
    │  - firstValueFrom() → Observable → Promise
    │
 8. 상품 정보 조회 (TCP → Product Service)
    │  - ClientProxy.send(PRODUCT_PATTERNS.FIND_ONE, { id })
    │  - 상품명, 가격 스냅샷 획득
    │
 9. Order + OrderItem DB 저장 (orders.db)
    │  - TypeORM cascade save
    │
10. 이벤트 발행 (Redis Pub/Sub)
    │  - ClientProxy.emit(EVENT_PATTERNS.ORDER_CREATED, orderData)
    │
11. Product Service (@EventPattern 'order.created')
    │  - 재고 차감 (stock -= quantity)
    │
12. ServiceResponse<Order> 반환
    │  → TCP 응답 → API Gateway → HTTP 응답
```

---

## 통신 패턴

### TCP 동기 통신 (Request-Response)

```
┌──────────────┐                    ┌──────────────┐
│ API Gateway  │  ClientProxy.send  │  Service     │
│              │ ─────────────────▶ │              │
│              │  @MessagePattern   │              │
│              │ ◀───────────────── │              │
│              │  ServiceResponse   │              │
└──────────────┘                    └──────────────┘
```

### Redis 비동기 이벤트 (Fire-and-Forget)

```
┌──────────────┐                    ┌──────────────┐
│Order Service │  ClientProxy.emit  │   Redis      │
│              │ ─────────────────▶ │  (Pub/Sub)   │
│              │                    └──────┬───────┘
│              │                           │ @EventPattern
│              │                    ┌──────▼───────┐
└──────────────┘                    │Product Service│
                                    │ (이벤트 핸들러)│
                                    └──────────────┘
```

---

## 상세 컨벤션 문서

### 서비스 구성

| 문서 | 내용 |
|------|------|
| [Gateway 프록시](../convention/gateway-proxy.md) | API Gateway의 HTTP → TCP 프록시 패턴, 에러 매핑 |
| [마이크로서비스](../convention/microservice.md) | TCP Transport 설정, @MessagePattern, ServiceResponse |
| [메시징](../convention/messaging.md) | TCP 동기 + Redis 비동기, Hybrid 앱, ClientProxy 패턴 |

### 인증

| 문서 | 내용 |
|------|------|
| [JWT 인증](../convention/jwt-auth.md) | Gateway 레벨 JWT 인증, 비밀번호 해싱, 토큰 발급/검증 |

### 데이터

| 문서 | 내용 |
|------|------|
| [Entity / Database](../convention/entity.md) | TypeORM + SQLite, Database-per-Service, 스냅샷 필드 |
| [공유 라이브러리](../convention/shared-library.md) | @app/shared DTO, 인터페이스, 상수, 배럴 export |

### 구조

| 문서 | 내용 |
|------|------|
| [모듈 구성](../convention/module.md) | NestJS Monorepo, AppModule, Feature Module, DI 토큰 |
| [Docker 인프라](../convention/docker.md) | Docker Compose, 멀티스테이지 빌드, 환경변수 오버라이드 |

---

## 아키텍처 결정 요약표

| 항목 | 결정 | 근거 |
|------|------|------|
| **서비스 구성** | API Gateway + 3 마이크로서비스 | 학습 목적, 도메인별 분리 (User, Product, Order) |
| **통신 프로토콜** | NestJS TCP Transport | 프레임워크 내장, 별도 인프라 불필요 |
| **비동기 이벤트** | Redis Pub/Sub | 서비스 간 느슨한 결합, 재고 차감 등 |
| **인증 위치** | Gateway 전용 | 마이크로서비스는 인증 미포함, 관심사 분리 |
| **DB 전략** | Database-per-Service (SQLite) | 서비스 독립성, 학습용 경량 DB |
| **ORM** | TypeORM (better-sqlite3) | NestJS 통합, synchronize: true (학습용) |
| **공유 코드** | @app/shared 라이브러리 | DTO·상수·인터페이스 중앙 관리, 타입 안전성 |
| **빌드** | webpack: true (Monorepo) | @app/shared path alias 해석, 단일 번들 출력 |
| **비밀번호** | Node.js crypto.scrypt | 외부 의존성 없음 (bcrypt 대체) |
| **응답 포맷** | ServiceResponse\<T\> | 마이크로서비스 간 일관된 응답 구조 |
| **컨테이너화** | 단일 Dockerfile + ARG APP_NAME | 4개 앱을 하나의 Dockerfile로 빌드 |
| **포트 전략** | Gateway만 외부 노출 (:3000) | 마이크로서비스는 내부 네트워크 전용 |

---

## 주의사항

1. **서비스 독립 기동**: 특정 서비스가 중단되어도 나머지는 정상 동작한다. 다만, 해당 서비스에 TCP 요청 시 `ECONNREFUSED` 에러가 발생한다.
2. **TCP host 바인딩**: 마이크로서비스의 TCP host는 반드시 `'0.0.0.0'`으로 설정해야 Docker 네트워크에서 접근 가능하다.
3. **환경변수 오버라이드**: `.env`는 로컬 기본값(`localhost`), Docker에서는 `docker-compose.yml`의 `environment`에서 서비스명으로 오버라이드한다.
4. **Hybrid 앱**: Product Service만 TCP + Redis 두 Transport를 동시에 사용한다 (`connectMicroservice()` x2).
5. **서비스 간 FK 없음**: `Order.userId`, `OrderItem.productId`는 FK가 아닌 단순 값이다. 참조 무결성은 애플리케이션 레벨에서 처리한다.
6. **ValidationPipe whitelist 미사용**: DTO에 class-validator 데코레이터가 없으므로 `whitelist: true` 설정 시 모든 프로퍼티가 제거된다.
