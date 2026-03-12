/**
 * Users 마이크로서비스 컨트롤러 (User Service)
 *
 * [역할]
 * TCP 메시지 패턴을 수신하여 UsersService로 위임한다.
 * HTTP 컨트롤러가 아니므로 @Get(), @Post() 대신 @MessagePattern()을 사용한다.
 *
 * [@MessagePattern() 동작 원리]
 * 1. NestFactory.createMicroservice()로 생성된 앱은 TCP 소켓을 열고 대기한다.
 * 2. 클라이언트(API Gateway)가 ClientProxy.send('user.findOne', payload)를 호출하면
 *    TCP 프레임에 { pattern: 'user.findOne', data: payload } 형태로 직렬화되어 전송된다.
 * 3. User Service의 TCP 서버가 수신하고 @MessagePattern('user.findOne') 핸들러를 찾아 실행한다.
 * 4. 핸들러 반환값이 직렬화되어 클라이언트로 응답된다.
 * 5. 클라이언트의 firstValueFrom(clientProxy.send(...))가 이 응답을 받는다.
 *
 * [ServiceResponse 패턴]
 * 마이크로서비스에서 예외를 throw하면 RpcException으로 변환된다.
 * 학습 편의를 위해 try/catch로 잡아 ServiceResponse<T> 형태로 래핑하여 반환한다.
 * Gateway 측에서 response.success를 확인하여 HttpException을 던진다.
 */
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { UsersService } from './users.service';
import {
  USER_PATTERNS,
  CreateUserDto,
  ValidateUserDto,
  UserResponseDto,
  ServiceResponse,
} from '@app/shared';

@Controller()
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * TCP 패턴: user.findAll
   * 전체 사용자 목록을 반환한다.
   */
  @MessagePattern(USER_PATTERNS.FIND_ALL)
  async findAll(): Promise<ServiceResponse<UserResponseDto[]>> {
    try {
      const data = await this.usersService.findAll();
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '알 수 없는 오류',
        statusCode: 500,
      };
    }
  }

  /**
   * TCP 패턴: user.findOne
   * @param payload - { id: number }
   */
  @MessagePattern(USER_PATTERNS.FIND_ONE)
  async findOne(
    @Payload() payload: { id: number },
  ): Promise<ServiceResponse<UserResponseDto>> {
    try {
      const data = await this.usersService.findOne(payload.id);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '사용자를 찾을 수 없습니다.',
        statusCode: 404,
      };
    }
  }

  /**
   * TCP 패턴: user.create
   * 회원가입 요청을 처리한다.
   * @param createUserDto - 이메일, 비밀번호, 이름
   */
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
        error: error instanceof Error ? error.message : '회원가입에 실패했습니다.',
        statusCode: 400,
      };
    }
  }

  /**
   * TCP 패턴: user.validate
   * 로그인 시 이메일 + 비밀번호 자격증명을 검증한다.
   * @param validateDto - 이메일, 비밀번호
   */
  @MessagePattern(USER_PATTERNS.VALIDATE)
  async validateUser(
    @Payload() validateDto: ValidateUserDto,
  ): Promise<ServiceResponse<UserResponseDto>> {
    try {
      const data = await this.usersService.validateUser(validateDto);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '인증에 실패했습니다.',
        statusCode: 401,
      };
    }
  }
}
