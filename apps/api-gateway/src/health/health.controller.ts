/**
 * 헬스체크 컨트롤러 (API Gateway)
 *
 * [역할]
 * GET /health → API Gateway 상태 확인
 *
 * [@nestjs/terminus 없이 구현]
 * 학습 단계에서 의존성을 최소화하기 위해 간단한 JSON 응답으로 구현한다.
 * 프로덕션에서는 @nestjs/terminus + TypeOrmHealthIndicator 등을 사용하는 것이 좋다.
 *
 * [향후 개선 방향]
 * - @nestjs/terminus 설치 후 HealthCheckService 사용
 * - 각 마이크로서비스 TCP 연결 상태 확인
 * - Redis 연결 상태 확인
 * - DB 연결 상태 확인
 */
import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

interface HealthStatus {
  status: 'ok' | 'error';
  timestamp: string;
  service: string;
  version: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  /**
   * GET /health
   * Gateway 상태를 반환한다.
   */
  @Get()
  @ApiOperation({
    summary: 'API Gateway 헬스체크',
    description: 'API Gateway 서버의 상태를 확인합니다.',
  })
  @ApiResponse({
    status: 200,
    description: '서버 정상 동작 중',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'ok' },
        timestamp: { type: 'string', example: '2026-03-12T00:00:00.000Z' },
        service: { type: 'string', example: 'api-gateway' },
        version: { type: 'string', example: '0.1.0' },
      },
    },
  })
  check(): HealthStatus {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'api-gateway',
      version: '0.1.0',
    };
  }
}
