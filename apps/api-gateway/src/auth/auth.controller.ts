/**
 * Auth 컨트롤러 (API Gateway)
 *
 * [엔드포인트]
 * POST /auth/login    → 로그인, JWT 발급
 * POST /auth/register → 회원가입
 *
 * 두 엔드포인트 모두 Public (JWT Guard 미적용)
 */
import { Controller, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import {
  LoginDto,
  CreateUserDto,
  LoginResponseDto,
  UserResponseDto,
} from '@app/shared';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * POST /auth/login
   * 이메일 + 비밀번호로 로그인하여 JWT 토큰을 발급받는다.
   */
  @Post('login')
  @HttpCode(HttpStatus.OK) // 기본값이 201이므로 200으로 명시 변경
  @ApiOperation({
    summary: '로그인',
    description:
      '이메일과 비밀번호로 로그인합니다. 성공 시 JWT accessToken을 반환합니다.',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: '로그인 성공 - accessToken 반환',
    type: LoginResponseDto,
  })
  @ApiResponse({ status: 401, description: '이메일 또는 비밀번호 불일치' })
  async login(@Body() loginDto: LoginDto): Promise<LoginResponseDto> {
    return this.authService.login(loginDto);
  }

  /**
   * POST /auth/register
   * 새 계정을 생성한다. 성공 시 생성된 사용자 정보를 반환한다.
   * (비밀번호는 응답에 포함되지 않음)
   */
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: '회원가입',
    description:
      '새 계정을 생성합니다. 이메일은 중복될 수 없습니다.',
  })
  @ApiBody({ type: CreateUserDto })
  @ApiResponse({
    status: 201,
    description: '회원가입 성공 - 생성된 사용자 정보 반환',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 400, description: '이미 사용 중인 이메일' })
  async register(@Body() createUserDto: CreateUserDto): Promise<UserResponseDto> {
    return this.authService.register(createUserDto);
  }
}
