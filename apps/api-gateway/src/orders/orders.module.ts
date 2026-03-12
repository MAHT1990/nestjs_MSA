/**
 * Orders 프록시 모듈 (API Gateway)
 * order-service(TCP)로 요청을 전달하는 컨트롤러를 포함한다.
 */
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { OrdersController } from './orders.controller';
import { AuthModule } from '../auth/auth.module';
import { SERVICE_TOKENS } from '@app/shared';

@Module({
  imports: [
    AuthModule,

    ClientsModule.register([
      {
        name: SERVICE_TOKENS.ORDER_SERVICE,
        transport: Transport.TCP,
        options: {
          host: process.env.ORDER_SERVICE_HOST ?? 'localhost',
          port: parseInt(process.env.ORDER_SERVICE_PORT ?? '3003', 10),
        },
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [],
})
export class OrdersModule {}
