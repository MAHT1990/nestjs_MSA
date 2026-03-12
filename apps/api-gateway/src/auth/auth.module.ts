/**
 * JWT 인증 모듈
 *
 * [포함 구성요소]
 * - PassportModule: Passport.js 통합 (전략 기반 인증 프레임워크)
 * - JwtModule: JWT 토큰 발급/검증
 * - JwtStrategy: 'jwt' 이름의 Passport 전략 (Bearer 토큰 검증)
 * - JwtAuthGuard: @UseGuards(JwtAuthGuard)로 엔드포인트 보호
 * - ClientsModule: user-service TCP 클라이언트 (자격증명 검증용)
 *
 * [exports]
 * JwtAuthGuard와 JwtStrategy를 export하여 다른 모듈에서 재사용할 수 있게 한다.
 */
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './jwt-auth.guard';
import { SERVICE_TOKENS } from '@app/shared';

@Module({
  imports: [
    /**
     * PassportModule: Passport 전략 등록 기반 모듈
     * defaultStrategy를 'jwt'로 설정하면 @UseGuards(AuthGuard())처럼 전략명 생략 가능
     */
    PassportModule.register({ defaultStrategy: 'jwt' }),

    /**
     * JwtModule: JWT 토큰 생성/검증 모듈
     * secret: 서명/검증에 사용할 시크릿 키 (환경변수에서 주입)
     * signOptions.expiresIn: 토큰 만료 시간 (1h, 7d 등 ms 문자열 또는 초 단위 숫자)
     */
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'default-secret-change-in-production',
      signOptions: { expiresIn: process.env.JWT_EXPIRES_IN ?? '1h' },
    }),

    /**
     * ClientsModule.register(): 마이크로서비스 클라이언트 등록
     * name: DI 토큰 (SERVICE_TOKENS.USER_SERVICE = 'USER_SERVICE')
     * transport: Transport.TCP → TCP 소켓 통신
     * options.host/port: user-service 주소
     *
     * 이 설정으로 @Inject(SERVICE_TOKENS.USER_SERVICE) ClientProxy 주입이 가능해진다.
     */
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
  controllers: [AuthController],
  providers: [
    AuthService,
    /**
     * JwtStrategy를 providers에 등록하면 NestJS가 Passport에 'jwt' 전략으로 자동 등록한다.
     * @UseGuards(AuthGuard('jwt')) 또는 @UseGuards(JwtAuthGuard) 사용 시 이 전략이 실행된다.
     */
    JwtStrategy,
    JwtAuthGuard,
  ],
  /**
   * JwtAuthGuard와 JwtStrategy를 export하여
   * UsersModule, ProductsModule, OrdersModule에서 @UseGuards(JwtAuthGuard)를 사용할 수 있게 한다.
   */
  exports: [JwtAuthGuard, JwtStrategy, PassportModule],
})
export class AuthModule {}
