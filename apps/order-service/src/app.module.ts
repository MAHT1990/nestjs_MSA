/**
 * Order Service 루트 모듈
 * 주문 CRUD 및 이벤트 발행 기능을 담당한다.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from './orders/entities/order.entity';
import { OrderItem } from './orders/entities/order-item.entity';
import { OrdersModule } from './orders/orders.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.ORDER_DB_PATH ?? './data/orders.db',
      entities: [Order, OrderItem],
      synchronize: true,
    }),
    // OrdersModule 내부에서 ClientsModule (Product TCP + Redis EventBus)을 등록한다.
    OrdersModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
