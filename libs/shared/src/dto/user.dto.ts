// User 관련 공유 DTO
// API Gateway와 User Service 사이에서 직렬화/역직렬화에 사용된다.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 회원가입 요청 DTO
 * POST /auth/register 또는 TCP user.create 메시지 페이로드
 */
export class CreateUserDto {
  @ApiProperty({ example: 'user@example.com', description: '이메일 (로그인 ID)' })
  email: string;

  @ApiProperty({ example: 'password123', description: '비밀번호 (평문, 서비스 내부에서 해싱)' })
  password: string;

  @ApiProperty({ example: '홍길동', description: '사용자 이름' })
  name: string;
}

/**
 * 사용자 정보 수정 요청 DTO
 * TCP user.update 메시지 페이로드
 */
export class UpdateUserDto {
  @ApiPropertyOptional({ example: '김길동', description: '변경할 이름' })
  name?: string;

  @ApiPropertyOptional({ example: 'newpassword456', description: '변경할 비밀번호' })
  password?: string;
}

/**
 * 로그인 요청 DTO
 * POST /auth/login 바디
 */
export class LoginDto {
  @ApiProperty({ example: 'user@example.com', description: '이메일' })
  email: string;

  @ApiProperty({ example: 'password123', description: '비밀번호' })
  password: string;
}

/**
 * 자격증명 검증 요청 DTO
 * Gateway → User Service TCP user.validate 페이로드
 */
export class ValidateUserDto {
  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: 'password123' })
  password: string;
}

/**
 * 사용자 응답 DTO
 * password 필드는 절대 포함하지 않는다.
 */
export class UserResponseDto {
  @ApiProperty({ example: 1, description: '사용자 ID' })
  id: number;

  @ApiProperty({ example: 'user@example.com', description: '이메일' })
  email: string;

  @ApiProperty({ example: '홍길동', description: '이름' })
  name: string;

  @ApiProperty({ description: '계정 생성일' })
  createdAt: Date;

  @ApiProperty({ description: '계정 수정일' })
  updatedAt: Date;
}

/**
 * 로그인 성공 응답 DTO
 * POST /auth/login 응답
 */
export class LoginResponseDto {
  @ApiProperty({ description: 'JWT 액세스 토큰' })
  accessToken: string;

  @ApiProperty({ description: '토큰 타입', example: 'Bearer' })
  tokenType: string;

  @ApiProperty({ description: '만료 시간 (초)', example: 3600 })
  expiresIn: number;

  @ApiProperty({ description: '로그인한 사용자 정보', type: UserResponseDto })
  user: UserResponseDto;
}
