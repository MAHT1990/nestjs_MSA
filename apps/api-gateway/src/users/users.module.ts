/**
 * Users 프록시 모듈 (API Gateway)
 * user-service(TCP)로 요청을 전달하는 컨트롤러를 포함한다.
 *
 * [ClientsModule 등록]
 * AuthModule에서도 동일한 USER_SERVICE 클라이언트를 등록하지만,
 * 각 모듈은 독립적인 ClientProxy 인스턴스를 가져야 하므로 별도 등록한다.
 */
import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { UsersController } from './users.controller';
import { AuthModule } from '../auth/auth.module';
import { SERVICE_TOKENS } from '@app/shared';

@Module({
  imports: [
    /**
     * AuthModule을 import하면 JwtAuthGuard, JwtStrategy가 이 모듈 컨텍스트에서 사용 가능하다.
     * @UseGuards(JwtAuthGuard)가 UsersController에서 동작하기 위해 필요하다.
     */
    AuthModule,

    ClientsModule.register([
      {
        name: SERVICE_TOKENS.USER_SERVICE,
        transport: Transport.TCP,
        options: {
          host: process.env.USER_SERVICE_HOST ?? 'localhost',
          port: parseInt(process.env.USER_SERVICE_PORT ?? '3001', 10),
        },
      },
    ]),
  ],
  controllers: [UsersController],
  providers: [],
})
export class UsersModule {}
