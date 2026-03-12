/**
 * Product Service 진입점 (TCP :3002 + Redis Subscriber)
 *
 * [하이브리드 마이크로서비스 패턴]
 * Product Service는 두 가지 통신 채널을 동시에 처리한다:
 *
 * 1. TCP (포트 3002): API Gateway 및 Order Service의 동기 요청 처리
 *    - @MessagePattern(PRODUCT_PATTERNS.FIND_ALL) 등
 *
 * 2. Redis Pub/Sub: Order Service가 발행한 비동기 이벤트 구독
 *    - @EventPattern(EVENT_PATTERNS.ORDER_CREATED) → 재고 차감
 *
 * [connectMicroservice() 사용 이유]
 * NestFactory.createMicroservice()는 단일 transport만 지원한다.
 * 여러 transport를 동시에 사용하려면 NestFactory.create() + connectMicroservice()를 조합한다.
 * (Hybrid Application 패턴)
 */
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  /**
   * Hybrid Application 생성
   * HTTP 서버 없이 마이크로서비스만 실행하려면 { noGlobalPrefix: true } 옵션을 사용한다.
   * inheritAppConfig: true → 글로벌 파이프, 필터 등을 마이크로서비스에도 적용
   */
  const app = await NestFactory.create(AppModule);

  // --- TCP 서버 (동기 요청 처리) ---
  const tcpPort = parseInt(process.env.PRODUCT_SERVICE_PORT ?? '3002', 10);
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.TCP,
    options: {
      host: '0.0.0.0',
      port: tcpPort,
    },
  });

  // --- Redis Pub/Sub 구독자 (비동기 이벤트 처리) ---
  // order.created 이벤트를 구독하여 재고를 차감한다.
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.REDIS,
    options: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
    },
  });

  // 모든 마이크로서비스 연결 시작 후 app.listen() 호출
  await app.startAllMicroservices();

  // HTTP 포트를 열지 않으려면 app.init()을 사용한다.
  // Product Service는 HTTP 엔드포인트가 없으므로 init()으로 대체.
  await app.init();

  console.log(`Product Service TCP is listening on port ${tcpPort}`);
  console.log(
    `Product Service Redis subscriber connected to ${process.env.REDIS_HOST ?? 'localhost'}:${process.env.REDIS_PORT ?? '6379'}`,
  );
}

bootstrap();
