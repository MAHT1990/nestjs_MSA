# Docker 인프라 컨벤션

## 개요

Docker Compose로 5개 서비스(API Gateway + 3 마이크로서비스 + Redis)를 로컬에서 실행한다. 단일 `Dockerfile`을 `ARG APP_NAME`으로 분기하여 4개 앱을 빌드한다.

## 구조

```
프로젝트 루트/
├── Dockerfile            # 멀티스테이지 빌드 (ARG APP_NAME)
├── docker-compose.yml    # 5개 서비스 정의
├── Makefile              # 편의 명령어
├── .env.example          # 환경변수 템플릿
└── .env                  # 실제 환경변수 (gitignore)
```

## 사용 패턴

### 컨테이너 구성

```
┌─────────────────────────────────────────────────────┐
│  msa-network (bridge)                                │
│                                                      │
│  ┌──────────────┐     ┌──────────────┐              │
│  │ api-gateway  │────▶│ user-service │              │
│  │ :3000 (외부) │     │ :3001 (내부) │              │
│  │              │────▶│              │              │
│  │              │     └──────────────┘              │
│  │              │     ┌──────────────┐              │
│  │              │────▶│product-service│              │
│  │              │     │ :3002 (내부) │              │
│  │              │     └──────────────┘              │
│  │              │     ┌──────────────┐              │
│  │              │────▶│order-service │              │
│  └──────────────┘     │ :3003 (내부) │              │
│                       └──────────────┘              │
│  ┌──────────────┐                                    │
│  │    Redis     │ ← 모든 서비스가 연결               │
│  │ :6379 (내부) │                                    │
│  └──────────────┘                                    │
└─────────────────────────────────────────────────────┘
```

### Dockerfile 멀티스테이지

```dockerfile
# Stage 1: base — 의존성 설치 (캐시 레이어)
FROM node:20-alpine AS base
RUN apk add --no-cache python3 make g++   # node-gyp (SQLite)
COPY package*.json nest-cli.json tsconfig.json ./
RUN npm ci

# Stage 2: build — 특정 앱 빌드
FROM base AS build
ARG APP_NAME
COPY apps/ libs/ ./
RUN npx nest build ${APP_NAME}

# Stage 3: production — 최소 이미지
FROM node:20-alpine AS production
COPY --from=build /app/dist ./dist
RUN npm ci --omit=dev
USER node
CMD ["sh", "-c", "node dist/apps/${APP_NAME}/main"]
```

### docker-compose.yml YAML 앵커

```yaml
# 공통 설정을 앵커로 정의하여 중복 제거
x-app-common: &app-common
  build:
    context: .
    dockerfile: Dockerfile
  env_file: [.env]
  networks: [msa-network]
  restart: unless-stopped

services:
  user-service:
    <<: *app-common           # 공통 설정 상속
    build:
      args:
        APP_NAME: user-service  # 빌드할 앱 지정
    environment:
      REDIS_HOST: redis         # Docker 서비스명으로 오버라이드
```

### 기동 순서 제어

```yaml
redis:
  healthcheck:
    test: ["CMD", "redis-cli", "ping"]   # PONG 응답 시 healthy

user-service:
  depends_on:
    redis:
      condition: service_healthy          # Redis healthy 후 기동

api-gateway:
  depends_on:
    redis: { condition: service_healthy }
    user-service: { condition: service_started }
    product-service: { condition: service_started }
    order-service: { condition: service_started }
```

### 환경변수 오버라이드

`.env` 파일은 로컬 개발 기본값(`localhost`)을 포함한다. Docker 환경에서는 `docker-compose.yml`의 `environment`에서 서비스명으로 오버라이드한다.

| 변수 | .env (로컬) | docker-compose (Docker) |
|---|---|---|
| `USER_SERVICE_HOST` | `localhost` | `user-service` |
| `REDIS_HOST` | `localhost` | `redis` |

### Makefile 주요 명령어

```bash
make up           # docker compose up --build -d
make down         # docker compose down
make logs         # docker compose logs -f
make clean        # docker compose down -v (볼륨 삭제)
make restart-user-service   # 특정 서비스 재시작
make shell-api-gateway      # 컨테이너 셸 접속
```

### 볼륨

```yaml
volumes:
  redis-data:        # Redis 데이터 영속
  user-db-data:      # users.db 영속
  product-db-data:   # products.db 영속
  order-db-data:     # orders.db 영속
```

## 주의사항

1. **포트 노출**: 외부에 노출되는 포트는 `api-gateway:3000`뿐이다. 마이크로서비스는 `expose`(내부 전용)를 사용한다.
2. **node-gyp**: `better-sqlite3`가 네이티브 바인딩을 사용하므로 `python3`, `make`, `g++`가 빌드 이미지에 필요하다.
3. **npm ci**: `--ignore-scripts` 없이 실행해야 네이티브 모듈이 컴파일된다.
4. **TCP host 바인딩**: 마이크로서비스의 `main.ts`에서 TCP host를 반드시 `'0.0.0.0'`으로 설정해야 Docker 네트워크에서 접근 가능하다. `HOST` 환경변수를 바인딩 주소로 사용하면 안 된다.
5. **.env 미포함**: `.env`는 `.gitignore`에 등록되어 있다. 최초 실행 시 `cp .env.example .env` 필수.
6. **볼륨 삭제**: `make clean`(= `docker compose down -v`)은 SQLite 데이터와 Redis 데이터를 모두 삭제한다.
