/**
 * API Gateway 진입점 (HTTP :3000)
 * 외부 HTTP 요청을 수신하고 각 마이크로서비스로 프록시한다.
 *
 * [부트스트랩 순서]
 * 1. NestFactory.create() → Express 기반 HTTP 서버 생성
 * 2. ValidationPipe 등록 → 요청 DTO 자동 검증
 * 3. Swagger 설정 → /api-docs 경로에 문서 노출
 * 4. CORS 활성화 → 프론트엔드와의 크로스 오리진 통신 허용
 * 5. app.listen() → HTTP 포트 바인딩
 */
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // --- 글로벌 파이프 ---
  // transform: true → 요청 바디를 DTO 클래스 인스턴스로 자동 변환
  // whitelist: true → DTO에 선언되지 않은 프로퍼티는 자동 제거
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
    }),
  );

  // --- CORS 설정 ---
  // 학습용이므로 모든 오리진 허용. 프로덕션에서는 origin을 명시해야 한다.
  app.enableCors();

  // --- Swagger 문서 설정 ---
  // DocumentBuilder로 메타데이터를 구성하고 SwaggerModule이 /api-docs에 UI를 마운트한다.
  const config = new DocumentBuilder()
    .setTitle('NestJS MSA Learning Project')
    .setDescription(
      'NestJS Microservices Architecture 학습 프로젝트 API 문서\n\n' +
        '**인증 방법**: 로그인 후 발급받은 JWT 토큰을 Authorize 버튼에 입력하세요. (Bearer 포함)',
    )
    .setVersion('0.1.0')
    .addBearerAuth(
      {
        // JWT Bearer 인증 스키마 정의
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'POST /auth/login 으로 발급받은 Access Token 입력',
        in: 'header',
      },
      'JWT-auth', // 이 이름을 @ApiBearerAuth('JWT-auth') 데코레이터에서 참조한다
    )
    .addTag('Auth', '인증 (회원가입, 로그인)')
    .addTag('Users', '사용자 프로필 관리')
    .addTag('Products', '상품 목록/상세/등록')
    .addTag('Orders', '주문 생성/조회')
    .addTag('Health', '헬스체크')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document);

  const port = process.env.API_GATEWAY_PORT ?? 3000;
  await app.listen(port);

  console.log(`API Gateway is running on: http://localhost:${port}`);
  console.log(`Swagger UI: http://localhost:${port}/api-docs`);
}

bootstrap();
