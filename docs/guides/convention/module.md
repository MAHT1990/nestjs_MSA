# 모듈 구성 컨벤션

## 개요

NestJS Monorepo 모드로 4개 앱(`api-gateway`, `user-service`, `product-service`, `order-service`)과 1개 라이브러리(`shared`)를 관리한다. 각 앱은 독립된 `AppModule`을 가지며, 도메인별로 Feature Module을 분리한다.

## 구조

```
nest-cli.json (monorepo: true)
├── api-gateway        (type: application)
├── user-service       (type: application)
├── product-service    (type: application)
├── order-service      (type: application)
└── shared             (type: library)
```

## 사용 패턴

### Monorepo 설정

```json
// nest-cli.json
{
  "monorepo": true,
  "root": "apps/api-gateway",
  "compilerOptions": { "webpack": true },
  "projects": {
    "api-gateway": {
      "type": "application",
      "root": "apps/api-gateway",
      "entryFile": "main",
      "sourceRoot": "apps/api-gateway/src"
    },
    "shared": {
      "type": "library",
      "root": "libs/shared",
      "entryFile": "index",
      "sourceRoot": "libs/shared/src"
    }
  }
}
```

### App Module 패턴

**API Gateway:**
```typescript
// apps/api-gateway/src/app.module.ts
@Module({
  imports: [
    AuthModule,       // JWT 인증 + User Service TCP
    UsersModule,      // /users 프록시
    ProductsModule,   // /products 프록시
    OrdersModule,     // /orders 프록시
    HealthModule,     // /health
  ],
})
export class AppModule {}
```

**마이크로서비스:**
```typescript
// apps/user-service/src/app.module.ts
@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.USER_DB_PATH ?? './data/users.db',
      entities: [User],
      synchronize: true,
    }),
    UsersModule,
  ],
})
export class AppModule {}
```

### Feature Module 패턴

```typescript
// apps/user-service/src/users/users.module.ts
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),  // Repository<User> DI 등록
  ],
  controllers: [UsersController],     // @MessagePattern 핸들러
  providers: [UsersService],          // 비즈니스 로직
})
export class UsersModule {}
```

### Gateway 프록시 Module

```typescript
// apps/api-gateway/src/products/products.module.ts
@Module({
  imports: [
    AuthModule,                        // JwtAuthGuard 사용을 위해
    ClientsModule.register([{
      name: SERVICE_TOKENS.PRODUCT_SERVICE,
      transport: Transport.TCP,
      options: {
        host: process.env.PRODUCT_SERVICE_HOST ?? 'localhost',
        port: parseInt(process.env.PRODUCT_SERVICE_PORT ?? '3002', 10),
      },
    }]),
  ],
  controllers: [ProductsController],
})
export class ProductsModule {}
```

### DI 토큰 패턴

```typescript
// 등록: ClientsModule.register([{ name: SERVICE_TOKENS.USER_SERVICE, ... }])
// 주입: @Inject(SERVICE_TOKENS.USER_SERVICE) private readonly userClient: ClientProxy
```

### 빌드 명령어

```bash
nest build api-gateway         # 단일 앱 빌드
nest build user-service
npm run build:all              # 전체 앱 순차 빌드
npm run start:gateway          # api-gateway --watch 모드
npm run start:user             # user-service --watch 모드
```

## 모듈 의존 관계

```
api-gateway/AppModule
├── AuthModule
│   ├── PassportModule
│   ├── JwtModule
│   └── ClientsModule (USER_SERVICE TCP)
├── UsersModule
│   ├── AuthModule (re-import for JwtAuthGuard)
│   └── ClientsModule (USER_SERVICE TCP)
├── ProductsModule
│   ├── AuthModule
│   └── ClientsModule (PRODUCT_SERVICE TCP)
├── OrdersModule
│   ├── AuthModule
│   └── ClientsModule (ORDER_SERVICE TCP)
└── HealthModule

user-service/AppModule
├── TypeOrmModule.forRoot (SQLite)
└── UsersModule
    └── TypeOrmModule.forFeature([User])

order-service/AppModule
├── TypeOrmModule.forRoot (SQLite)
└── OrdersModule
    ├── TypeOrmModule.forFeature([Order, OrderItem])
    └── ClientsModule (PRODUCT_SERVICE TCP + REDIS_EVENT_BUS)
```

## 주의사항

1. **webpack: true**: `nest-cli.json`에서 webpack을 활성화하여 `@app/shared` path alias를 번들 시 해석한다. `false`로 변경 시 `rootDir` 설정이 필요하다.
2. **AuthModule import**: `@UseGuards(JwtAuthGuard)`를 사용하는 모듈은 `AuthModule`을 import해야 한다. `PassportModule`이 export되어야 Strategy가 동작한다.
3. **ClientsModule 중복 등록**: 각 프록시 모듈이 독립적으로 `ClientsModule.register()`를 호출한다. 글로벌 등록(`ClientsModule.registerAsync()`)도 가능하지만 학습 목적상 명시적 등록을 선택했다.
4. **서비스 독립 기동**: 특정 마이크로서비스가 중단되어도 나머지는 정상 동작한다. 다만, 해당 서비스에 TCP 요청을 보내면 `ECONNREFUSED` 에러가 발생한다.
