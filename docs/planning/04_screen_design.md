# 04. 화면 설계 (API 기반)

> 이 프로젝트는 API 기반 학습 프로젝트이므로, "화면"은 API 엔드포인트, 문서 구조, 프로젝트 구조, 학습자 User Flow를 포함합니다.

---

## 화면(뷰) 목록

| ID | 화면명 | 분류 | 대상 사용자 |
|---|---|---|---|
| SC-001 | README / 학습 가이드 | Public | UT-001, UT-002, UT-003 |
| SC-002 | 프로젝트 디렉토리 구조 | Public | UT-001, UT-002, UT-003 |
| SC-003 | Docker Compose 실행 가이드 | Public | UT-001 |
| SC-004 | API Gateway 엔드포인트 명세 | Main | UT-001, UT-002 |
| SC-005 | Swagger / OpenAPI 문서 (런타임 UI) | Main | UT-001, UT-002, UT-003 |
| SC-006 | 통신 패턴 학습 가이드 | Sub | UT-001, UT-002, UT-003 |
| SC-007 | 헬스체크 및 디버깅 가이드 | System | UT-001, UT-002 |

---

## API Gateway 엔드포인트 설계

### Auth (인증)
| Method | Path | 설명 | 인증 |
|---|---|---|---|
| POST | /auth/login | 로그인, JWT 토큰 발급 | Public |
| POST | /auth/register | 회원가입 | Public |

### Users (사용자)
| Method | Path | 설명 | 인증 |
|---|---|---|---|
| GET | /users/profile | 내 프로필 조회 | JWT |

### Products (상품)
| Method | Path | 설명 | 인증 |
|---|---|---|---|
| GET | /products | 상품 목록 조회 | Public |
| GET | /products/:id | 상품 상세 조회 | Public |
| POST | /products | 상품 등록 | JWT |

### Orders (주문)
| Method | Path | 설명 | 인증 |
|---|---|---|---|
| POST | /orders | 주문 생성 | JWT |
| GET | /orders | 내 주문 목록 조회 | JWT |
| GET | /orders/:id | 주문 상세 조회 | JWT |

### System
| Method | Path | 설명 | 인증 |
|---|---|---|---|
| GET | /health | Gateway 헬스체크 | Public |

---

## 프로젝트 디렉토리 구조

```
nestjs-msa-learning/
├── apps/
│   ├── api-gateway/          # API Gateway (HTTP :3000)
│   │   ├── src/
│   │   │   ├── auth/         # JWT 인증 모듈
│   │   │   ├── users/        # User 프록시 컨트롤러
│   │   │   ├── products/     # Product 프록시 컨트롤러
│   │   │   ├── orders/       # Order 프록시 컨트롤러
│   │   │   └── health/       # 헬스체크
│   │   └── ...
│   ├── user-service/         # User Service (TCP :3001)
│   │   ├── src/
│   │   │   ├── users/        # 사용자 CRUD + 인증
│   │   │   └── ...
│   │   └── ...
│   ├── product-service/      # Product Service (TCP :3002)
│   │   ├── src/
│   │   │   ├── products/     # 상품 CRUD
│   │   │   └── ...
│   │   └── ...
│   └── order-service/        # Order Service (TCP :3003)
│       ├── src/
│       │   ├── orders/       # 주문 CRUD + 이벤트 발행
│       │   └── ...
│       └── ...
├── libs/
│   └── shared/               # 공유 DTO, 인터페이스, 상수
│       ├── dto/
│       ├── interfaces/
│       └── constants/
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 전체 화면 흐름 (Site Map)

```
[프로젝트 진입 (GitHub/로컬)]
    │
    ├── SC-001 README / 학습 가이드
    │       │
    │       ├── SC-002 프로젝트 디렉토리 구조
    │       │
    │       ├── SC-003 Docker Compose 실행 가이드
    │       │       │
    │       │       ├── SC-004 API Gateway 엔드포인트 명세
    │       │       │
    │       │       ├── SC-005 Swagger UI (http://localhost:3000/api)
    │       │       │
    │       │       └── SC-007 헬스체크 및 디버깅 가이드
    │       │
    │       └── SC-006 통신 패턴 학습 가이드
```

---

## User Flow

### UF-001: 처음 실행 후 API 테스트 (UT-001)

```
README 확인 → 디렉토리 구조 파악 → docker compose up 실행
    → 실행 성공? → (예) 헬스체크 확인 → Swagger 접근 → API 테스트 → 성공
                  → (아니오) 디버깅 가이드 참조 → 재시도
```

### UF-002: 통신 패턴 분석 (UT-002 / UT-003)

```
README 확인 → 통신 패턴 가이드 → 동기(TCP) 코드 분석 + 비동기(Event) 코드 분석
    → API 엔드포인트 명세 확인 → Swagger로 실제 통신 확인 → 소재 확보 완료
```

---

## 기능 커버리지

| 핵심 기능 | 매핑 화면 |
|---|---|
| 독립 마이크로서비스 (3개) | SC-002, SC-006 |
| API Gateway | SC-004, SC-005 |
| 동기 통신 (TCP/Redis) | SC-006 |
| 비동기 이벤트 통신 | SC-006 |
| DTO 공유 라이브러리 | SC-002 |
| Database-per-Service | SC-002 |
| 헬스체크 | SC-007 |
| Docker Compose | SC-003 |
| 학습 가이드 README | SC-001 |
| JWT Gateway 인증 | SC-004, SC-005 |

FR 커버리지: **10/10 (100%)**
