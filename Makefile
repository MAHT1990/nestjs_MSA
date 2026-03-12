# =============================================================================
# Makefile - NestJS MSA 편의 명령어 모음
#
# 사용 예시:
#   make up          전체 서비스 기동
#   make down        전체 서비스 종료
#   make build       Docker 이미지 빌드 (캐시 무시)
#   make logs        전체 로그 스트리밍
#   make restart-api-gateway  특정 서비스 재시작
#   make clean       컨테이너 + 볼륨 완전 삭제
# =============================================================================

.PHONY: up down build rebuild logs clean \
        restart-api-gateway restart-user-service \
        restart-product-service restart-order-service restart-redis \
        ps shell-gateway shell-user shell-product shell-order shell-redis \
        env-check

# ---------------------------------------------------------------------------
# 기본 명령어
# ---------------------------------------------------------------------------

## up: 전체 서비스를 백그라운드로 기동한다 (이미지가 없으면 자동 빌드)
up:
	docker compose up --build -d
	@echo ""
	@echo "서비스 기동 완료. 아래 명령어로 상태를 확인하세요:"
	@echo "  make ps      컨테이너 상태 확인"
	@echo "  make logs    전체 로그 스트리밍"
	@echo "  curl http://localhost:3000/health  API Gateway 헬스체크"

## up-fg: 전체 서비스를 포그라운드로 기동한다 (로그가 터미널에 출력됨)
up-fg:
	docker compose up --build

## down: 전체 서비스를 종료한다 (볼륨은 유지)
down:
	docker compose down
	@echo "서비스 종료 완료. 볼륨 데이터는 유지됩니다."
	@echo "볼륨까지 삭제하려면: make clean"

## build: 캐시 없이 Docker 이미지를 새로 빌드한다
build:
	docker compose build --no-cache

## rebuild: 이미지를 다시 빌드하고 서비스를 재기동한다
rebuild:
	docker compose down
	docker compose up --build -d

# ---------------------------------------------------------------------------
# 로그 명령어
# ---------------------------------------------------------------------------

## logs: 전체 서비스 로그를 스트리밍한다
logs:
	docker compose logs -f

## logs-gateway: api-gateway 로그만 스트리밍한다
logs-gateway:
	docker compose logs -f api-gateway

## logs-user: user-service 로그만 스트리밍한다
logs-user:
	docker compose logs -f user-service

## logs-product: product-service 로그만 스트리밍한다
logs-product:
	docker compose logs -f product-service

## logs-order: order-service 로그만 스트리밍한다
logs-order:
	docker compose logs -f order-service

## logs-redis: redis 로그만 스트리밍한다
logs-redis:
	docker compose logs -f redis

# ---------------------------------------------------------------------------
# 서비스 재시작 명령어
# 특정 서비스만 재시작할 때 사용한다 (NFR-005: 서비스 독립 기동)
# ---------------------------------------------------------------------------

## restart-api-gateway: api-gateway 서비스만 재시작한다
restart-api-gateway:
	docker compose restart api-gateway
	@echo "api-gateway 재시작 완료"

## restart-user-service: user-service만 재시작한다
restart-user-service:
	docker compose restart user-service
	@echo "user-service 재시작 완료"

## restart-product-service: product-service만 재시작한다
restart-product-service:
	docker compose restart product-service
	@echo "product-service 재시작 완료"

## restart-order-service: order-service만 재시작한다
restart-order-service:
	docker compose restart order-service
	@echo "order-service 재시작 완료"

## restart-redis: redis만 재시작한다
restart-redis:
	docker compose restart redis
	@echo "redis 재시작 완료"

# ---------------------------------------------------------------------------
# 컨테이너 셸 접속
# ---------------------------------------------------------------------------

## shell-gateway: api-gateway 컨테이너에 sh 셸로 접속한다
shell-gateway:
	docker compose exec api-gateway sh

## shell-user: user-service 컨테이너에 sh 셸로 접속한다
shell-user:
	docker compose exec user-service sh

## shell-product: product-service 컨테이너에 sh 셸로 접속한다
shell-product:
	docker compose exec product-service sh

## shell-order: order-service 컨테이너에 sh 셸로 접속한다
shell-order:
	docker compose exec order-service sh

## shell-redis: redis 컨테이너에서 redis-cli를 실행한다
shell-redis:
	docker compose exec redis redis-cli

# ---------------------------------------------------------------------------
# 상태 확인
# ---------------------------------------------------------------------------

## ps: 실행 중인 컨테이너 목록과 상태를 출력한다
ps:
	docker compose ps

## env-check: .env 파일 존재 여부를 확인한다
env-check:
	@if [ ! -f .env ]; then \
		echo "[경고] .env 파일이 없습니다. .env.example을 복사하여 생성하세요:"; \
		echo "  cp .env.example .env"; \
		exit 1; \
	else \
		echo ".env 파일 확인 완료"; \
	fi

# ---------------------------------------------------------------------------
# 정리 명령어
# ---------------------------------------------------------------------------

## clean: 컨테이너, 볼륨, 네트워크를 모두 삭제한다 (데이터 초기화)
clean:
	docker compose down -v --remove-orphans
	@echo ""
	@echo "[주의] 모든 볼륨(SQLite DB, Redis 데이터)이 삭제되었습니다."
	@echo "서비스를 다시 기동하려면: make up"

## clean-images: 이 프로젝트의 Docker 이미지까지 삭제한다
clean-images:
	docker compose down -v --remove-orphans --rmi local
	@echo "컨테이너, 볼륨, 로컬 이미지 모두 삭제 완료"

# ---------------------------------------------------------------------------
# 도움말
# ---------------------------------------------------------------------------

## help: 사용 가능한 명령어 목록을 출력한다
help:
	@echo "NestJS MSA - 사용 가능한 make 명령어:"
	@echo ""
	@grep -E '^## ' Makefile | sed 's/## /  /'
	@echo ""
	@echo "예시:"
	@echo "  make up                    전체 기동"
	@echo "  make logs                  전체 로그"
	@echo "  make restart-user-service  user-service만 재시작"
	@echo "  make clean                 모든 데이터 초기화"

.DEFAULT_GOAL := help
