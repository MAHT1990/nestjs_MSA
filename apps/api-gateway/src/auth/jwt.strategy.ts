/**
 * JWT Passport 전략
 *
 * [동작 원리]
 * 1. HTTP 요청의 Authorization 헤더에서 'Bearer <token>'을 추출한다.
 * 2. passport-jwt가 토큰을 JWT_SECRET으로 서명 검증한다.
 * 3. 검증 성공 시 validate() 메서드가 디코딩된 페이로드를 받는다.
 * 4. validate() 반환값이 req.user에 주입된다.
 * 5. JwtAuthGuard가 보호하는 핸들러에서 @Request() req로 접근 가능하다.
 */
import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '@app/shared';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      // Authorization: Bearer <token> 헤더에서 토큰을 추출하는 방법
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      // true로 설정하면 만료된 토큰도 허용 (학습용이므로 false 권장)
      ignoreExpiration: false,
      // 토큰 서명 검증에 사용할 시크릿 키
      secretOrKey: process.env.JWT_SECRET ?? 'default-secret-change-in-production',
    });
  }

  /**
   * 토큰 검증 성공 후 실행되는 메서드.
   * 반환값이 req.user에 주입된다.
   *
   * @param payload - JWT 페이로드 (JwtPayload 인터페이스 참고)
   */
  validate(payload: JwtPayload): JwtPayload {
    // 여기서 DB 조회 등 추가 검증을 할 수 있다.
    // 학습용으로는 페이로드를 그대로 반환하여 req.user = payload로 사용한다.
    return {
      sub: payload.sub,
      email: payload.email,
    };
  }
}
