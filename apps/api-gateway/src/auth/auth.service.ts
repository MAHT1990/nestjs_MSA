/**
 * Auth 서비스 (API Gateway 레이어)
 *
 * [역할]
 * - Gateway 레벨의 인증 로직 조율
 * - User Service에 TCP로 자격증명 검증/사용자 생성 위임
 * - JWT 액세스 토큰 발급
 *
 * [통신 흐름]
 * login():    Client → POST /auth/login → AuthService.login() → TCP user.validate → JWT 발급
 * register(): Client → POST /auth/register → AuthService.register() → TCP user.create → 사용자 반환
 */
import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import {
  SERVICE_TOKENS,
  USER_PATTERNS,
  LoginDto,
  CreateUserDto,
  ValidateUserDto,
  UserResponseDto,
  LoginResponseDto,
  ServiceResponse,
  JwtPayload,
} from '@app/shared';

@Injectable()
export class AuthService {
  constructor(
    /**
     * @Inject(SERVICE_TOKENS.USER_SERVICE) 로 DI 컨테이너에서
     * 'USER_SERVICE' 토큰으로 등록된 ClientProxy를 주입한다.
     * ClientsModule.register()에서 등록할 때 name: SERVICE_TOKENS.USER_SERVICE와 일치해야 한다.
     */
    @Inject(SERVICE_TOKENS.USER_SERVICE)
    private readonly userClient: ClientProxy,

    /**
     * JwtService는 AuthModule에서 JwtModule.register()로 등록한다.
     * sign(): 페이로드를 받아 서명된 JWT 문자열 반환
     * verify(): JWT 검증 (JwtStrategy가 자동으로 호출)
     */
    private readonly jwtService: JwtService,
  ) {}

  /**
   * 로그인 처리
   * 1. User Service에 자격증명 검증 요청 (TCP 동기)
   * 2. 검증 성공 시 JWT 토큰 발급
   *
   * @param loginDto - 이메일 + 비밀번호
   */
  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const validatePayload: ValidateUserDto = {
      email: loginDto.email,
      password: loginDto.password,
    };

    // ClientProxy.send() → TCP 동기 통신
    // 첫 번째 인자: 메시지 패턴 (User Service의 @MessagePattern과 일치해야 함)
    // 두 번째 인자: 페이로드 (직렬화되어 전송됨)
    // firstValueFrom(): Observable을 Promise로 변환
    const response = await firstValueFrom<ServiceResponse<UserResponseDto>>(
      this.userClient.send(USER_PATTERNS.VALIDATE, validatePayload),
    );

    if (!response.success || !response.data) {
      throw new UnauthorizedException(response.error ?? '이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const user = response.data;

    // JWT 페이로드 구성
    // sub: subject (표준 클레임) - 사용자 식별자
    // email: 사용자 이메일 (커스텀 클레임)
    const jwtPayload: JwtPayload = {
      sub: String(user.id),
      email: user.email,
    };

    // JwtService.sign()이 페이로드를 JWT_SECRET으로 서명하여 토큰을 생성한다.
    const accessToken = this.jwtService.sign(jwtPayload);

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: 3600, // JWT_EXPIRES_IN 설정에 맞춰 조정 (초 단위)
      user,
    };
  }

  /**
   * 회원가입 처리
   * User Service에 사용자 생성 요청 (TCP 동기)
   *
   * @param createUserDto - 이메일, 비밀번호, 이름
   */
  async register(createUserDto: CreateUserDto): Promise<UserResponseDto> {
    const response = await firstValueFrom<ServiceResponse<UserResponseDto>>(
      this.userClient.send(USER_PATTERNS.CREATE, createUserDto),
    );

    if (!response.success || !response.data) {
      throw new UnauthorizedException(response.error ?? '회원가입에 실패했습니다.');
    }

    return response.data;
  }
}
