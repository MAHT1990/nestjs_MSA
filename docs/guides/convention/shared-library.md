# 공유 라이브러리 컨벤션

## 개요

`libs/shared/`는 모든 서비스가 공유하는 DTO, 인터페이스, 상수를 관리한다. `@app/shared` path alias로 import하며, NestJS Monorepo의 `library` 타입으로 등록되어 있다.

## 구조

```
libs/shared/src/
├── index.ts                  # 배럴 진입점 (모든 하위 export 재export)
├── dto/
│   ├── index.ts              # DTO 배럴
│   ├── user.dto.ts           # CreateUserDto, LoginDto, UserResponseDto 등
│   ├── product.dto.ts        # CreateProductDto, CheckStockDto 등
│   ├── order.dto.ts          # CreateOrderDto, OrderCreatedEventDto, OrderStatus 등
│   └── pagination.dto.ts     # PaginationQueryDto, PaginatedResponseDto<T>
├── interfaces/
│   ├── index.ts
│   ├── service-response.interface.ts    # ServiceResponse<T>
│   ├── jwt-payload.interface.ts         # JwtPayload
│   └── message-patterns.interface.ts    # 패턴 타입 추론
└── constants/
    ├── index.ts
    ├── message-patterns.ts   # USER_PATTERNS, PRODUCT_PATTERNS, ORDER_PATTERNS, EVENT_PATTERNS
    └── service-tokens.ts     # SERVICE_TOKENS (DI 토큰)
```

## 사용 패턴

### Import 방식

```typescript
// 모든 서비스에서 동일한 import 경로
import {
  CreateUserDto,
  UserResponseDto,
  USER_PATTERNS,
  SERVICE_TOKENS,
  ServiceResponse,
  JwtPayload,
} from '@app/shared';
```

### Path Alias 설정

```json
// tsconfig.json
{
  "compilerOptions": {
    "paths": {
      "@app/shared": ["libs/shared/src/index.ts"],
      "@app/shared/*": ["libs/shared/src/*"]
    }
  }
}
```

### DTO 구성 규칙

각 도메인의 DTO 파일은 아래 타입을 포함한다:

| 타입 | 용도 | 예시 |
|---|---|---|
| `Create{Domain}Dto` | 생성 요청 페이로드 | `CreateUserDto { email, password, name }` |
| `Update{Domain}Dto` | 수정 요청 (Partial) | `UpdateUserDto { name?, password? }` |
| `{Domain}ResponseDto` | 응답 (민감 정보 제외) | `UserResponseDto { id, email, name, ... }` |
| 도메인 특화 DTO | 특수 용도 | `LoginDto`, `CheckStockDto`, `OrderCreatedEventDto` |

### ServiceResponse 인터페이스

```typescript
// libs/shared/src/interfaces/service-response.interface.ts
export interface ServiceResponse<T = any> {
  success: boolean;       // 성공 여부
  data?: T;               // 성공 시 데이터
  error?: string;         // 실패 시 에러 메시지
  statusCode?: number;    // 실패 시 HTTP 상태 코드
}
```

### 메시지 패턴 상수

```typescript
// libs/shared/src/constants/message-patterns.ts
export const USER_PATTERNS = {
  FIND_ALL: 'user.findAll',
  FIND_ONE: 'user.findOne',
  CREATE: 'user.create',
  VALIDATE: 'user.validate',
  // ...
} as const;

export const EVENT_PATTERNS = {
  ORDER_CREATED: 'order.created',
  STOCK_INSUFFICIENT: 'stock.insufficient',
} as const;
```

### Swagger 데코레이터

DTO 클래스에는 `@ApiProperty` / `@ApiPropertyOptional` 데코레이터가 적용되어 Swagger 문서가 자동 생성된다.

```typescript
export class CreateUserDto {
  @ApiProperty({ example: 'user@example.com', description: '이메일' })
  email: string;

  @ApiProperty({ example: 'password123', description: '비밀번호' })
  password: string;
}
```

## 주의사항

1. **배럴 export 필수**: 새 DTO/인터페이스/상수를 추가하면 해당 디렉토리의 `index.ts`에 export를 추가해야 한다. 그래야 `@app/shared`로 import 가능하다.
2. **class-validator 미적용**: 현재 DTO에 `@IsEmail()`, `@IsString()` 등 class-validator 데코레이터가 없다. `ValidationPipe({ whitelist: true })`를 사용하려면 데코레이터를 추가해야 한다.
3. **webpack 번들링**: `nest-cli.json`에서 `webpack: true`로 설정되어 있어, `@app/shared` path alias가 빌드 시 자동 해석된다.
4. **DTO는 class**: 인터페이스가 아닌 클래스로 정의한다. Swagger 데코레이터와 ValidationPipe의 런타임 타입 체크에 필요하다.
5. **`as const` 어서션**: 메시지 패턴 상수에 `as const`를 적용하여 리터럴 타입으로 추론한다. 타입 안전성을 보장한다.
