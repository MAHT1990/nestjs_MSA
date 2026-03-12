/**
 * JWT 인증 가드
 *
 * [동작 원리]
 * AuthGuard('jwt')를 상속하면 NestJS가 자동으로 JwtStrategy.validate()를 호출한다.
 * 컨트롤러 메서드에 @UseGuards(JwtAuthGuard)를 붙이면:
 *   1. 요청이 들어올 때 이 가드가 먼저 실행된다.
 *   2. JwtStrategy가 Authorization 헤더를 검증한다.
 *   3. 검증 실패 시 401 UnauthorizedException을 자동으로 반환한다.
 *   4. 검증 성공 시 req.user에 페이로드가 주입되고 핸들러로 진행된다.
 *
 * [클래스를 별도로 만드는 이유]
 * AuthGuard('jwt')를 직접 사용할 수도 있지만, 클래스로 래핑하면:
 * - canActivate()를 오버라이드하여 커스텀 로직 추가 가능
 * - 예외 처리 커스터마이징 가능
 * - DI 컨테이너를 통한 의존성 주입 가능
 */
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  // 필요 시 canActivate()를 오버라이드하여 추가 로직을 삽입할 수 있다.
  // 예: Role-based 권한 체크, IP 화이트리스트, 감사 로그 등
}
