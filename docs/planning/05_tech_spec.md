# 05. 기술 스펙 조사

## 기술 스택

| 영역 | 추천 기술 | 근거 |
|---|---|---|
| Runtime | Node.js 20 LTS | NestJS 공식 지원, 생태계 안정성 |
| Framework | NestJS 10.x (Monorepo) | Microservice Transport 내장, 구조적 코드 |
| Database | SQLite + TypeORM | 설치 불필요, 파일 단위 Database-per-Service |
| Message Broker | Redis 7 (alpine) | NestJS 공식 지원, 동기+비동기 모두 가능 |
| API Gateway | NestJS 자체 구현 | 학습 목적상 내부 로직 직접 노출 |
| 인증 | JWT (@nestjs/jwt + @nestjs/passport) | Gateway 레벨 중앙 인증 |
| 컨테이너 | Docker Compose v2 | 로컬 학습 환경 최적 |
| API 문서 | Swagger (@nestjs/swagger) | 대화형 API 테스트 UI |
| 헬스체크 | @nestjs/terminus | 서비스 상태 확인 |

---

## 시스템 아키텍처

### 아키텍처 패턴
모듈러 모놀리스 + 경량 MSA 분리 (NestJS Monorepo, apps/ 단위 서비스)

### 아키텍처 다이어그램

```
[학습자 - curl/Postman]
        │
        ▼ REST HTTP
[API Gateway :3000] ── JWT 인증
        │
   ┌────┼────────┐
   │    │        │
   ▼    ▼        ▼
[User  [Product [Order
 Svc    Svc      Svc
 :3001] :3002]   :3003]
   │    │        │
   ▼    ▼        ▼
[users [products [orders
 .db]   .db]      .db]

   └────┼────────┘
        │
   [Redis 7 :6379]
   (이벤트 브로커)
```

### 통신 흐름

- **동기 (TCP Request-Response)**: Gateway → ClientProxy → @MessagePattern → Service
- **비동기 (Redis Pub-Sub)**: Service → emit('event') → @EventPattern → 다른 Service
- **예시**: 주문 생성 시 Order Service가 `order.created` 이벤트 발행 → Product Service가 재고 차감

### 데이터 흐름 (주문 생성 시나리오)

```
1. Client → POST /orders (Bearer JWT)
2. Gateway → JWT Guard 검증
3. Gateway → Order Service (TCP: create_order)
4. Order Service → User Service (TCP: validate_user) [선택적]
5. Order Service → Product Service (TCP: check_stock)
6. Order Service → orders.db 저장
7. Order Service → Redis emit('order.created')
8. Product Service → @EventPattern('order.created') → 재고 차감
9. Gateway ← Order Service 응답
10. Client ← 201 Created
```

---

## 핵심 패키지 목록

| 패키지 | 용도 | 연동 난이도 |
|---|---|---|
| @nestjs/microservices | TCP/Redis Transport, ClientProxy | 낮음 |
| @nestjs/jwt + @nestjs/passport | JWT 발급/검증 | 낮음 |
| @nestjs/terminus | 헬스체크 엔드포인트 | 낮음 |
| @nestjs/swagger | Swagger UI 자동 생성 | 낮음 |
| @nestjs/typeorm + typeorm | ORM | 낮음 |
| better-sqlite3 | SQLite 드라이버 | 낮음 |
| ioredis | Redis 드라이버 | 낮음 (NestJS 내부 처리) |

---

## Docker Compose 컨테이너 구성

| 서비스명 | 이미지 | 포트 | 비고 |
|---|---|---|---|
| api-gateway | node:20-alpine (빌드) | 3000 (외부 노출) | 단일 진입점 |
| user-service | node:20-alpine (빌드) | 3001 (내부) | TCP Transport |
| product-service | node:20-alpine (빌드) | 3002 (내부) | TCP Transport |
| order-service | node:20-alpine (빌드) | 3003 (내부) | TCP Transport |
| redis | redis:7-alpine | 6379 (내부) | 이벤트 브로커 |

**총 5개 서비스** (NFR-001 6개 이하 충족)

---

## 기술적 리스크

| 리스크 | 완화 방안 |
|---|---|
| TypeORM + SQLite 네이티브 바인딩 | Docker 빌드 시 node-gyp 포함 확인 |
| Redis 기동 순서 | docker-compose depends_on + healthcheck |
| NestJS Monorepo tsconfig 복잡성 | @nestjs/cli workspace 명령어 사용 |

---

## NFR 충족 확인

| NFR | 충족 | 비고 |
|---|---|---|
| 경량 의존성 (6개 이하) | ✅ | 5개 컨테이너 |
| 로컬 실행 가능 | ✅ | SQLite + Redis alpine |
| TypeScript strict | ✅ | tsconfig strict: true |
| 서비스 독립 기동 | ✅ | TCP 포트 분리 + 독립 DB |
| 코드 가독성 | ✅ | 학습 포인트 주석 포함 |
