# Guide 문서 인덱스

## 개요

이 디렉토리는 NestJS 기반 마이크로서비스 아키텍처(API Gateway + User/Product/Order Service + Redis) 프로젝트의 아키텍처, 코딩 컨벤션, 인프라 패턴을 문서화합니다.

---

## 디렉토리 구조

```
docs/guides/
├── INDEX.md                                # ← 현재 문서 (진입점)
│
├── architecture/
│   └── msa-architecture.md                 # MSA 전체 아키텍처 다이어그램 + 요청 수명주기
│
└── convention/
    │
    │   # 서비스 구성
    ├── gateway-proxy.md                    # API Gateway HTTP → TCP 프록시 패턴
    ├── microservice.md                     # TCP 마이크로서비스 패턴 (@MessagePattern)
    ├── messaging.md                        # TCP 동기 + Redis 비동기 통신 패턴
    │
    │   # 인증
    ├── jwt-auth.md                         # JWT 인증 (Gateway 전용, scrypt 해싱)
    │
    │   # 데이터
    ├── entity.md                           # TypeORM 엔티티, Database-per-Service
    ├── shared-library.md                   # @app/shared DTO, 인터페이스, 상수
    │
    │   # 구조 & 인프라
    ├── module.md                           # NestJS Monorepo, 모듈 구성, DI 패턴
    └── docker.md                           # Docker Compose, 멀티스테이지 빌드
```

---

## 아키텍처

| 문서 | 설명 |
|------|------|
| [msa-architecture.md](./architecture/msa-architecture.md) | MSA 전체 구조, 요청 수명주기, 통신 패턴, 프로젝트 구조, 아키텍처 결정표 |

---

## 컨벤션

### 서비스 구성

| 문서 | 설명 | 관련 경로 |
|------|------|----------|
| [gateway-proxy.md](./convention/gateway-proxy.md) | API Gateway의 HTTP → TCP 프록시, 에러 매핑, Swagger | `apps/api-gateway/src/{domain}/` |
| [microservice.md](./convention/microservice.md) | TCP Transport, @MessagePattern, ServiceResponse 래핑 | `apps/{service}/src/{domain}/` |
| [messaging.md](./convention/messaging.md) | TCP send (동기) + Redis emit (비동기), Hybrid 앱 | `apps/*/src/main.ts`, `libs/shared/src/constants/` |

### 인증

| 문서 | 설명 | 관련 경로 |
|------|------|----------|
| [jwt-auth.md](./convention/jwt-auth.md) | JWT 발급/검증, Gateway 전용 인증, scrypt 비밀번호 해싱 | `apps/api-gateway/src/auth/` |

### 데이터

| 문서 | 설명 | 관련 경로 |
|------|------|----------|
| [entity.md](./convention/entity.md) | TypeORM + SQLite, Database-per-Service, 스냅샷 필드 | `apps/*/src/*/entities/` |
| [shared-library.md](./convention/shared-library.md) | @app/shared DTO, 인터페이스, 상수, 배럴 export | `libs/shared/src/` |

### 구조 & 인프라

| 문서 | 설명 | 관련 경로 |
|------|------|----------|
| [module.md](./convention/module.md) | NestJS Monorepo, AppModule, Feature Module, DI 토큰 | `apps/*/src/app.module.ts`, `nest-cli.json` |
| [docker.md](./convention/docker.md) | Docker Compose, 멀티스테이지 빌드, 환경변수 오버라이드 | `Dockerfile`, `docker-compose.yml`, `Makefile` |

---

## 서비스별 역할 요약

| 서비스 | 포트 | Transport | DB | 역할 |
|--------|------|-----------|-----|------|
| api-gateway | 3000 (HTTP, 외부) | - | - | JWT 인증, HTTP→TCP 프록시, Swagger |
| user-service | 3001 (TCP, 내부) | TCP | users.db | 사용자 CRUD, 비밀번호 해싱/검증 |
| product-service | 3002 (TCP, 내부) | TCP + Redis | products.db | 상품 CRUD, 재고 관리, 이벤트 수신 |
| order-service | 3003 (TCP, 내부) | TCP | orders.db | 주문 생성, 서비스 간 통신 오케스트레이션 |
| redis | 6379 (내부) | - | - | Pub/Sub 이벤트 버스 |

---

## 메시지 패턴 전체 목록

| 상수 | 패턴 | 방식 | 발신 → 수신 |
|------|------|------|-------------|
| `USER_PATTERNS.FIND_ALL` | `user.findAll` | TCP | Gateway → User |
| `USER_PATTERNS.FIND_ONE` | `user.findOne` | TCP | Gateway → User |
| `USER_PATTERNS.CREATE` | `user.create` | TCP | Gateway → User |
| `USER_PATTERNS.VALIDATE` | `user.validate` | TCP | Gateway → User |
| `PRODUCT_PATTERNS.FIND_ALL` | `product.findAll` | TCP | Gateway → Product |
| `PRODUCT_PATTERNS.FIND_ONE` | `product.findOne` | TCP | Gateway/Order → Product |
| `PRODUCT_PATTERNS.CREATE` | `product.create` | TCP | Gateway → Product |
| `PRODUCT_PATTERNS.UPDATE` | `product.update` | TCP | Gateway → Product |
| `PRODUCT_PATTERNS.DELETE` | `product.delete` | TCP | Gateway → Product |
| `PRODUCT_PATTERNS.CHECK_STOCK` | `product.checkStock` | TCP | Order → Product |
| `ORDER_PATTERNS.FIND_ALL` | `order.findAll` | TCP | Gateway → Order |
| `ORDER_PATTERNS.FIND_ONE` | `order.findOne` | TCP | Gateway → Order |
| `ORDER_PATTERNS.CREATE` | `order.create` | TCP | Gateway → Order |
| `EVENT_PATTERNS.ORDER_CREATED` | `order.created` | Redis | Order → Product |

---

## 파일 네이밍 규칙

| 레이어 | 파일명 패턴 | 예시 |
|--------|------------|------|
| 앱 진입점 | `main.ts` | `apps/api-gateway/src/main.ts` |
| 앱 모듈 | `app.module.ts` | `apps/user-service/src/app.module.ts` |
| Feature 모듈 | `{domain}.module.ts` | `users.module.ts` |
| Controller | `{domain}.controller.ts` | `users.controller.ts` |
| Service | `{domain}.service.ts` | `users.service.ts` |
| Entity | `{domain}.entity.ts` | `user.entity.ts` |
| DTO (공유) | `{domain}.dto.ts` | `user.dto.ts` |
| 상수 | `{domain}-patterns.ts` / `{domain}-tokens.ts` | `message-patterns.ts` |
| Seed | `{domain}.seed.ts` | `product.seed.ts` |
