# 01. 요구사항 구체화

## 서비스 개요

- **서비스명(가칭)**: NestJS MSA Learning Kit
- **도메인**: 백엔드 개발 교육 / 학습용 프로젝트
- **핵심 가치**: NestJS로 MSA 핵심 패턴(서비스 분리, 서비스 간 통신, API Gateway)을 직접 구현하며 체득
- **대상 사용자**: NestJS 기초를 이해한 백엔드 개발 학습자

---

## 기능 요구사항 (FR)

| ID | 카테고리 | 요구사항 | 우선순위 |
|---|---|---|---|
| FR-001 | Core | 독립 마이크로서비스 단위 구성 (User Service, Product Service, Order Service 3개) | Must |
| FR-002 | Core | API Gateway 구현 (단일 진입점, 내부 서비스 라우팅) | Must |
| FR-003 | Core | 동기 서비스 간 통신 (TCP/Redis Request-Response, @MessagePattern) | Must |
| FR-004 | Core | 비동기 이벤트 기반 통신 (@EventPattern, Redis Pub-Sub) | Should |
| FR-005 | Support | DTO 및 공유 라이브러리 구성 (libs/ 디렉토리) | Should |
| FR-006 | Core | 각 서비스별 독립 데이터 저장소 (Database-per-Service, SQLite) | Should |
| FR-007 | Support | 헬스 체크 엔드포인트 (@nestjs/terminus) | Could |
| FR-008 | Management | Docker Compose 기반 로컬 실행 환경 | Should |
| FR-009 | Management | 단계별 학습 가이드 문서 (README) | Must |
| FR-010 | Support | 기본 인증 흐름 실습 (JWT Gateway 인증) | Could |

---

## 비기능 요구사항 (NFR)

| ID | 영역 | 요구사항 | 측정 기준 | 우선순위 |
|---|---|---|---|---|
| NFR-001 | Maintainability | 경량 의존성 구성 | docker-compose 서비스 수 6개 이하 | Must |
| NFR-002 | Compatibility | 로컬 환경 실행 가능 | docker compose up 1회로 전체 기동 | Must |
| NFR-003 | Maintainability | TypeScript 엄격 모드 적용 | tsconfig strict: true, 컴파일 에러 0건 | Should |
| NFR-004 | Maintainability | 코드 가독성 및 주석 | 핵심 패턴 파일에 목적/동작 원리 주석 포함 | Should |
| NFR-005 | Scalability | 서비스 독립 기동 가능 | 특정 서비스 중단 시 나머지 정상 동작 | Should |

---

## 요약

- **FR**: 10개 (Must: 4, Should: 4, Could: 2)
- **NFR**: 5개 (Must: 2, Should: 3)
- **서비스 구성**: API Gateway + User Service + Product Service + Order Service + Redis = 5개 컨테이너
- **향후 확장 고려**: Circuit Breaker, 분산 추적(OpenTelemetry), 서비스 디스커버리
