/**
 * Users 프록시 컨트롤러 (API Gateway)
 *
 * [역할]
 * JWT 인증이 완료된 사용자의 프로필 요청을 user-service로 프록시한다.
 *
 * [엔드포인트]
 * GET /users/profile → 내 프로필 조회 (JWT 필요)
 *
 * [통신 흐름]
 * Client → GET /users/profile (Bearer JWT)
 *   → JwtAuthGuard → JwtStrategy.validate() → req.user = JwtPayload
 *   → UsersController.getProfile()
 *   → TCP user.findOne → User Service
 *   → 응답 반환
 */
import {
  Controller,
  Get,
  UseGuards,
  Request,
  Inject,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  SERVICE_TOKENS,
  USER_PATTERNS,
  UserResponseDto,
  ServiceResponse,
  JwtPayload,
} from '@app/shared';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(
    @Inject(SERVICE_TOKENS.USER_SERVICE)
    private readonly userClient: ClientProxy,
  ) {}

  /**
   * GET /users/profile
   * JWT 토큰에서 사용자 ID를 추출하여 프로필을 조회한다.
   *
   * @param req - req.user에 JwtPayload가 주입되어 있음 (JwtAuthGuard 처리 후)
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: '내 프로필 조회',
    description: 'JWT 토큰으로 인증된 사용자의 프로필 정보를 반환합니다.',
  })
  @ApiResponse({
    status: 200,
    description: '프로필 조회 성공',
    type: UserResponseDto,
  })
  @ApiResponse({ status: 401, description: 'JWT 토큰 없음 또는 만료' })
  async getProfile(
    @Request() req: { user: JwtPayload },
  ): Promise<UserResponseDto> {
    // req.user.sub: JWT 페이로드의 subject (사용자 ID 문자열)
    const userId = parseInt(req.user.sub, 10);

    const response = await firstValueFrom<ServiceResponse<UserResponseDto>>(
      this.userClient.send(USER_PATTERNS.FIND_ONE, { id: userId }),
    );

    if (!response.success || !response.data) {
      throw new HttpException(
        response.error ?? '사용자를 찾을 수 없습니다.',
        HttpStatus.NOT_FOUND,
      );
    }

    return response.data;
  }
}
