# JWT 인증 컨벤션

## 개요

JWT 인증은 API Gateway 레벨에서 중앙 처리된다. 개별 마이크로서비스는 인증을 수행하지 않으며, Gateway가 토큰을 검증한 후 추출된 사용자 정보를 페이로드에 포함하여 서비스로 전달한다.

## 구조

```
apps/api-gateway/src/auth/
├── auth.module.ts       # PassportModule, JwtModule, ClientsModule 등록
├── auth.controller.ts   # POST /auth/login, POST /auth/register
├── auth.service.ts      # JWT 발급, User Service TCP 위임
├── jwt.strategy.ts      # Passport JWT Strategy (토큰 검증)
└── jwt-auth.guard.ts    # JwtAuthGuard (엔드포인트 보호)
```

## 사용 패턴

### 인증 흐름

```
[회원가입]
Client → POST /auth/register { email, password, name }
  → AuthController.register()
    → AuthService.register()
      → TCP user.create → User Service
        → 비밀번호 해싱 (scrypt) → DB 저장
      ← UserResponseDto

[로그인]
Client → POST /auth/login { email, password }
  → AuthController.login()
    → AuthService.login()
      → TCP user.validate → User Service
        → 비밀번호 검증 (scrypt)
      ← UserResponseDto
      → JwtService.sign({ sub: userId, email })
    ← LoginResponseDto { accessToken, tokenType, expiresIn, user }

[인증된 요청]
Client → GET /users/profile (Authorization: Bearer <token>)
  → JwtAuthGuard → JwtStrategy.validate()
    → req.user = { sub: "1", email: "..." }
  → UsersController.getProfile()
    → TCP user.findOne { id: req.user.sub }
```

### JWT Strategy

```typescript
// apps/api-gateway/src/auth/jwt.strategy.ts
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET,
    });
  }

  // 토큰이 유효하면 이 메서드가 호출된다.
  // 반환값이 req.user에 주입된다.
  async validate(payload: JwtPayload): Promise<JwtPayload> {
    return { sub: payload.sub, email: payload.email };
  }
}
```

### Guard 적용

```typescript
// JWT 보호가 필요한 엔드포인트
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')   // Swagger에서 Bearer 인증 UI 활성화
@Get('profile')
async getProfile(@Request() req) {
  const userId = parseInt(req.user.sub, 10);
  // ...
}
```

### 비밀번호 해싱 (User Service)

```typescript
// apps/user-service/src/users/users.service.ts
// bcrypt 대신 Node.js 내장 crypto.scrypt 사용 (의존성 최소화)
private async hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${hash.toString('hex')}`;
  // 저장 형식: "{16바이트salt}:{64바이트hash}"
}
```

### JWT 페이로드 구조

```typescript
// libs/shared/src/interfaces/jwt-payload.interface.ts
interface JwtPayload {
  sub: string;      // 사용자 ID (문자열)
  email: string;    // 이메일
  iat?: number;     // 발급 시간 (자동)
  exp?: number;     // 만료 시간 (자동)
}
```

## 주의사항

1. **JWT_SECRET 관리**: `.env`의 `JWT_SECRET`은 반드시 32자 이상의 랜덤 문자열로 변경해야 한다. 기본값으로 배포 금지.
2. **sub는 문자열**: `JwtPayload.sub`은 `string` 타입이다. DB 조회 시 `parseInt(req.user.sub, 10)`으로 변환한다.
3. **Gateway 전용**: 마이크로서비스는 인증 로직을 포함하지 않는다. Gateway가 인증을 완료한 후 userId를 페이로드에 포함하여 전달한다.
4. **PassportModule export**: `AuthModule`이 `PassportModule`을 export하므로, `@UseGuards(JwtAuthGuard)`를 사용하는 다른 모듈은 `AuthModule`을 import해야 한다.
5. **비밀번호 응답 제외**: `UserResponseDto`에는 `password` 필드가 없다. `UsersService.toResponseDto()`에서 제외한다.
