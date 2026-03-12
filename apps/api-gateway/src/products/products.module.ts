/**
 * Products 프록시 모듈 (API Gateway)
 * product-service(TCP)로 요청을 전달하는 컨트롤러를 포함한다.
 */
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ProductsController } from './products.controller';
import { AuthModule } from '../auth/auth.module';
import { SERVICE_TOKENS } from '@app/shared';

@Module({
  imports: [
    AuthModule,

    ClientsModule.register([
      {
        name: SERVICE_TOKENS.PRODUCT_SERVICE,
        transport: Transport.TCP,
        options: {
          host: process.env.PRODUCT_SERVICE_HOST ?? 'localhost',
          port: parseInt(process.env.PRODUCT_SERVICE_PORT ?? '3002', 10),
        },
      },
    ]),
  ],
  controllers: [ProductsController],
  providers: [],
})
export class ProductsModule {}
