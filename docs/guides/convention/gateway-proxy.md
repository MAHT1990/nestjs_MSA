# API Gateway 프록시 컨벤션

## 개요

API Gateway(`apps/api-gateway/`)는 외부 HTTP 요청을 받아 내부 마이크로서비스로 TCP 프록시하는 단일 진입점이다.
직접적인 비즈니스 로직은 없으며, 인증 검증 후 `ClientProxy.send()`로 요청을 위임한다.

## 구조

```
apps/api-gateway/src/
├── main.ts                    # HTTP 서버 부트스트랩 (:3000)
├── app.module.ts              # 루트 모듈 (5개 모듈 import)
├── auth/                      # 인증 모듈 (→ jwt-auth.md 참조)
│   ├── auth.module.ts
│   ├── auth.controller.ts     # POST /auth/login, /auth/register
│   ├── auth.service.ts        # JWT 발급, User Service TCP 호출
│   ├── jwt.strategy.ts
│   └── jwt-auth.guard.ts
├── users/
│   ├── users.module.ts        # ClientsModule (USER_SERVICE TCP)
│   └── users.controller.ts    # GET /users/profile
├── products/
│   ├── products.module.ts     # ClientsModule (PRODUCT_SERVICE TCP)
│   └── products.controller.ts # GET/POST /products
├── orders/
│   ├── orders.module.ts       # ClientsModule (ORDER_SERVICE TCP)
│   └── orders.controller.ts   # GET/POST /orders
└── health/
    ├── health.module.ts
    └── health.controller.ts   # GET /health
```

## 사용 패턴

### ClientProxy 등록 (Module)

각 프록시 모듈은 `ClientsModule.register()`로 TCP 클라이언트를 등록한다.

```typescript
// apps/api-gateway/src/products/products.module.ts
ClientsModule.register([
  {
    name: SERVICE_TOKENS.PRODUCT_SERVICE,   // DI 토큰
    transport: Transport.TCP,
    options: {
      host: process.env.PRODUCT_SERVICE_HOST ?? 'localhost',
      port: parseInt(process.env.PRODUCT_SERVICE_PORT ?? '3002', 10),
    },
  },
])
```

### ClientProxy.send() (Controller)

컨트롤러에서 `@Inject()`로 주입받은 `ClientProxy`를 통해 TCP 메시지를 전송한다.

```typescript
// apps/api-gateway/src/products/products.controller.ts
@Get()
async findAll() {
  const response = await firstValueFrom<ServiceResponse<ProductResponseDto[]>>(
    this.productClient.send(PRODUCT_PATTERNS.FIND_ALL, {}),
  );

  if (!response.success) {
    throw new HttpException(response.error, response.statusCode ?? 500);
  }
  return response.data;
}
```

**핵심 흐름:**
1. `ClientProxy.send(pattern, payload)` → Observable 반환
2. `firstValueFrom()` → Observable을 Promise로 변환
3. `ServiceResponse<T>` → `success` 필드로 성공/실패 판정
4. 실패 시 `HttpException`으로 변환하여 클라이언트에 응답

### JWT 보호 엔드포인트

인증이 필요한 엔드포인트는 `@UseGuards(JwtAuthGuard)`를 적용한다.

```typescript
// apps/api-gateway/src/orders/orders.controller.ts
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
@Post()
async create(@Request() req, @Body() createOrderDto) {
  const userId = parseInt(req.user.sub, 10);
  // userId를 DTO에 주입 후 TCP 전송
}
```

### Swagger 설정

`main.ts`에서 `DocumentBuilder`로 OpenAPI 문서를 구성한다.

```typescript
// apps/api-gateway/src/main.ts
const config = new DocumentBuilder()
  .setTitle('NestJS MSA Learning Project')
  .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth')
  .build();

SwaggerModule.setup('api-docs', app, document);
// → http://localhost:3000/api-docs
```

## 주의사항

1. **Gateway는 DB 접근 금지**: 비즈니스 로직과 데이터 접근은 반드시 마이크로서비스에 위임한다.
2. **ServiceResponse 검증 필수**: `response.success`를 반드시 확인하고, 실패 시 적절한 HTTP 상태 코드로 변환한다.
3. **환경변수 호스트명**: Docker 환경에서는 서비스명(`user-service`, `product-service` 등), 로컬에서는 `localhost`를 사용한다. `docker-compose.yml`의 `environment` 섹션에서 오버라이드한다.
4. **JWT userId 추출**: `req.user.sub`은 문자열이므로 `parseInt()`로 변환 후 사용한다.
5. **ValidationPipe**: `main.ts`에서 글로벌 등록. `transform: true`로 자동 타입 변환을 활성화한다.
