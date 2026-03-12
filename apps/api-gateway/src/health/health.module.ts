/**
 * 헬스체크 모듈 (API Gateway)
 * GET /health 엔드포인트를 제공한다.
 */
import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

@Module({
  imports: [],
  controllers: [HealthController],
  providers: [],
})
export class HealthModule {}
