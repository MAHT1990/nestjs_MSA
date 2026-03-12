# =============================================================================
# Dockerfile - NestJS MSA Monorepo
#
# 사용법:
#   docker build --build-arg APP_NAME=api-gateway -t api-gateway .
#   docker build --build-arg APP_NAME=user-service -t user-service .
#
# 빌드 스테이지:
#   base  → 공통 의존성 설치 (캐시 레이어)
#   build → nest build로 특정 앱 컴파일
#   prod  → dist만 복사, non-root 사용자로 실행
# =============================================================================

ARG APP_NAME=api-gateway

# -----------------------------------------------------------------------------
# Stage 1: base
# 공통 의존성을 설치한다. package.json이 변경되지 않으면 이 레이어는 캐시된다.
# -----------------------------------------------------------------------------
FROM node:20-alpine AS base

# node-gyp(SQLite 네이티브 바인딩) 빌드에 필요한 도구 설치
RUN apk add --no-cache python3 make g++

WORKDIR /app

# 의존성 관련 파일만 먼저 복사하여 캐시 레이어를 분리한다
COPY package*.json ./
COPY nest-cli.json ./
COPY tsconfig.json ./

RUN npm ci

# -----------------------------------------------------------------------------
# Stage 2: build
# 소스 코드를 복사하고 NestJS CLI로 특정 앱을 빌드한다.
# -----------------------------------------------------------------------------
FROM base AS build

ARG APP_NAME

COPY apps/ ./apps/
COPY libs/ ./libs/

# apps/{APP_NAME}/tsconfig.app.json이 있어야 nest build가 동작한다
RUN npx nest build ${APP_NAME}

# -----------------------------------------------------------------------------
# Stage 3: production
# 빌드 결과물(dist)과 프로덕션 의존성만 복사하여 최종 이미지를 만든다.
# root 대신 node 사용자로 실행하여 보안을 강화한다.
# -----------------------------------------------------------------------------
FROM node:20-alpine AS production

ARG APP_NAME
ENV APP_NAME=${APP_NAME}
ENV NODE_ENV=production

# node-gyp 런타임 의존성 (SQLite 바인딩)
RUN apk add --no-cache python3 make g++

WORKDIR /app

# 프로덕션 의존성만 재설치 (devDependencies 제외)
COPY package*.json ./
RUN npm ci --omit=dev

# 빌드 결과물 복사
COPY --from=build /app/dist ./dist

# SQLite DB 파일이 저장될 디렉토리 생성 및 권한 설정
RUN mkdir -p /app/data && chown -R node:node /app

USER node

# 헬스체크: 컨테이너가 정상 기동 중인지 확인
# api-gateway는 HTTP, 마이크로서비스는 TCP 포트 확인
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
  CMD node -e "require('net').createConnection({port: process.env.APP_PORT || 3000, host: 'localhost'}).on('connect', () => process.exit(0)).on('error', () => process.exit(1))" || exit 1

# 실행 명령: dist/apps/{APP_NAME}/main.js 실행
CMD ["sh", "-c", "node dist/apps/${APP_NAME}/main"]
