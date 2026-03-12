/**
 * Orders 도메인 모듈 (Order Service)
 * TCP MessagePattern 핸들러, 비즈니스 로직 서비스, 이벤트 발행 로직을 포함한다.
 *
 * [ClientsModule 등록]
 * 1. PRODUCT_SERVICE (TCP): 재고 확인, 상품 상세 조회 (동기 요청)
 * 2. REDIS_EVENT_BUS (Redis): order.created 이벤트 발행 (비동기)
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { Order } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { SERVICE_TOKENS } from '@app/shared';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem]),

    ClientsModule.register([
      /**
       * Product Service TCP 클라이언트
       * 재고 확인 (check_stock), 상품 조회 (find_one) 등 동기 요청에 사용
       */
      {
        name: SERVICE_TOKENS.PRODUCT_SERVICE,
        transport: Transport.TCP,
        options: {
          host: process.env.PRODUCT_SERVICE_HOST ?? 'localhost',
          port: parseInt(process.env.PRODUCT_SERVICE_PORT ?? '3002', 10),
        },
      },

      /**
       * Redis 이벤트 버스 클라이언트
       * order.created 이벤트를 Pub/Sub으로 발행한다.
       *
       * [별도 토큰 'REDIS_EVENT_BUS' 사용 이유]
       * 같은 모듈에 TCP 클라이언트(PRODUCT_SERVICE)와 Redis 클라이언트를 모두 등록할 때,
       * 서로 다른 이름(DI 토큰)을 사용해야 올바른 ClientProxy가 주입된다.
       */
      {
        name: 'REDIS_EVENT_BUS',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_HOST ?? 'localhost',
          port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
        },
      },
    ]),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
