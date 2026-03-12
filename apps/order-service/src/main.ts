/**
 * Order Service 진입점 (TCP :3003)
 * NestJS Microservice로 실행되어 TCP 메시지 패턴을 처리한다.
 */
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const port = parseInt(process.env.ORDER_SERVICE_PORT ?? '3003', 10);

  const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.TCP,
    options: {
      host: '0.0.0.0',
      port,
    },
  });

  await app.listen();
  console.log(`Order Service is listening on TCP port ${port}`);
}

bootstrap();
