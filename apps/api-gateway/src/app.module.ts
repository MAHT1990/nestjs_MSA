/**
 * API Gateway 루트 모듈
 * 인증, 각 서비스 프록시 모듈을 조합한다.
 *
 * [모듈 구성]
 * - ConfigModule: 환경변수(.env) 로드
 * - AuthModule: JWT 전략, 가드, 로그인/회원가입 엔드포인트
 * - UsersModule: /users 프록시 (user-service TCP)
 * - ProductsModule: /products 프록시 (product-service TCP)
 * - OrdersModule: /orders 프록시 (order-service TCP)
 * - HealthModule: GET /health 헬스체크
 */
import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ProductsModule } from './products/products.module';
import { OrdersModule } from './orders/orders.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    AuthModule,
    UsersModule,
    ProductsModule,
    OrdersModule,
    HealthModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
