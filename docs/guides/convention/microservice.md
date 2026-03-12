# 마이크로서비스 컨벤션

## 개요

각 마이크로서비스(`user-service`, `product-service`, `order-service`)는 NestJS TCP Transport로 실행되며, `@MessagePattern()` 데코레이터로 메시지를 수신한다. HTTP 엔드포인트는 없고, API Gateway를 통해서만 접근 가능하다.

## 구조

```
apps/{service-name}/src/
├── main.ts              # NestFactory.createMicroservice (TCP)
├── app.module.ts        # TypeOrmModule.forRoot + 도메인 모듈
└── {domain}/
    ├── {domain}.module.ts      # TypeOrmModule.forFeature + Service/Controller
    ├── {domain}.controller.ts  # @MessagePattern 핸들러
    ├── {domain}.service.ts     # 비즈니스 로직 + Repository 접근
    └── entities/
        └── {domain}.entity.ts  # TypeORM Entity 정의
```

## 사용 패턴

### TCP 마이크로서비스 부트스트랩

```typescript
// apps/user-service/src/main.ts
const app = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
  transport: Transport.TCP,
  options: {
    host: '0.0.0.0',    // Docker 네트워크 접근을 위해 반드시 0.0.0.0
    port: parseInt(process.env.USER_SERVICE_PORT ?? '3001', 10),
  },
});
await app.listen();
```

### @MessagePattern 핸들러

TCP 메시지 패턴을 수신하여 비즈니스 로직으로 위임한다.

```typescript
// apps/user-service/src/users/users.controller.ts
@MessagePattern(USER_PATTERNS.CREATE)
async create(
  @Payload() createUserDto: CreateUserDto,
): Promise<ServiceResponse<UserResponseDto>> {
  try {
    const data = await this.usersService.create(createUserDto);
    return { success: true, data };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : '알 수 없는 오류',
      statusCode: 400,
    };
  }
}
```

### ServiceResponse 래핑 패턴

모든 마이크로서비스 핸들러는 `ServiceResponse<T>`로 래핑하여 반환한다.

```typescript
// libs/shared/src/interfaces/service-response.interface.ts
interface ServiceResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}
```

**래핑 이유:**
- 마이크로서비스에서 예외를 throw하면 `RpcException`으로 변환되어 디버깅이 어렵다.
- `try/catch`로 잡아 정형화된 응답으로 반환하면 Gateway에서 일관되게 처리 가능하다.

### Hybrid App 패턴 (Product Service)

Product Service는 TCP와 Redis를 동시에 수신하는 Hybrid App으로 구성된다.

```typescript
// apps/product-service/src/main.ts
const app = await NestFactory.create(AppModule);

// TCP 서버 (동기 요청)
app.connectMicroservice<MicroserviceOptions>({
  transport: Transport.TCP,
  options: { host: '0.0.0.0', port: 3002 },
});

// Redis 구독자 (비동기 이벤트)
app.connectMicroservice<MicroserviceOptions>({
  transport: Transport.REDIS,
  options: { host: process.env.REDIS_HOST, port: parseInt(process.env.REDIS_PORT) },
});

await app.startAllMicroservices();
await app.init();  // HTTP 포트 없이 초기화
```

## 주의사항

1. **host는 `'0.0.0.0'`**: Docker 내부에서 다른 컨테이너가 접근하려면 loopback(`localhost`)이 아닌 `0.0.0.0`에 바인딩해야 한다.
2. **ServiceResponse 필수**: 모든 `@MessagePattern` 핸들러는 `try/catch`로 감싸고 `ServiceResponse<T>`를 반환한다.
3. **@EventPattern은 반환값 없음**: Redis Pub/Sub 이벤트 핸들러(`@EventPattern`)는 fire-and-forget이므로 반환값이 Gateway로 전달되지 않는다.
4. **Hybrid App 주의**: `NestFactory.create()` + `connectMicroservice()` 조합 시, `app.init()`으로 초기화해야 한다 (`app.listen()`은 HTTP 포트를 여는 것이므로 불필요).
5. **메시지 패턴 상수**: `@MessagePattern()`과 `ClientProxy.send()`에서 동일한 상수(`USER_PATTERNS.CREATE` 등)를 사용해야 매칭된다. `libs/shared/src/constants/message-patterns.ts`에서 관리한다.
