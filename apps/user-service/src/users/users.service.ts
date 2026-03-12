/**
 * Users 비즈니스 로직 서비스 (User Service)
 *
 * [책임]
 * - 사용자 CRUD
 * - 비밀번호 해싱 및 검증 (crypto.scrypt 사용)
 * - 자격증명 검증 (로그인 시)
 *
 * [비밀번호 해싱 방식]
 * crypto 내장 모듈의 scrypt를 사용한다. (bcrypt 의존성 없이 동일한 보안 수준 제공)
 * 저장 형식: `{salt}:{hash}` (콜론 구분)
 *
 * [TypeORM Repository 패턴]
 * @InjectRepository(User) → TypeORM이 User 엔티티의 Repository를 주입한다.
 * Repository<User>.findOne(), .save(), .create() 등의 메서드로 DB 접근
 */
import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';
import { User } from './entities/user.entity';
import {
  CreateUserDto,
  ValidateUserDto,
  UserResponseDto,
} from '@app/shared';

// scrypt를 Promise 기반으로 사용하기 위해 promisify 적용
const scryptAsync = promisify(scrypt);

@Injectable()
export class UsersService {
  constructor(
    /**
     * @InjectRepository(User): TypeORM이 User 엔티티에 대한
     * Repository<User>를 DI 컨테이너에서 찾아 주입한다.
     * UsersModule에서 TypeOrmModule.forFeature([User])로 등록해야 동작한다.
     */
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  /**
   * 비밀번호 해싱
   * 1. randomBytes(16)으로 16바이트 salt 생성
   * 2. scrypt(password, salt, 64)로 64바이트 해시 생성
   * 3. `{salt}:{hash}` 형태의 문자열로 저장
   */
  private async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const hash = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${salt}:${hash.toString('hex')}`;
  }

  /**
   * 비밀번호 검증
   * 저장된 `{salt}:{hash}`에서 salt를 추출하여 동일한 방식으로 해싱 후 비교
   */
  private async verifyPassword(
    storedPassword: string,
    inputPassword: string,
  ): Promise<boolean> {
    const [salt, storedHash] = storedPassword.split(':');
    const hash = (await scryptAsync(inputPassword, salt, 64)) as Buffer;
    return hash.toString('hex') === storedHash;
  }

  /**
   * User 엔티티를 응답 DTO로 변환 (password 필드 제외)
   */
  private toResponseDto(user: User): UserResponseDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  /**
   * 전체 사용자 목록 조회
   */
  async findAll(): Promise<UserResponseDto[]> {
    const users = await this.userRepository.find();
    return users.map((user) => this.toResponseDto(user));
  }

  /**
   * ID로 사용자 조회
   * @throws NotFoundException - 사용자가 없으면 404
   */
  async findOne(id: number): Promise<UserResponseDto> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`ID ${id}인 사용자를 찾을 수 없습니다.`);
    }
    return this.toResponseDto(user);
  }

  /**
   * 사용자 생성 (회원가입)
   * @throws ConflictException - 이메일 중복 시 409
   */
  async create(createUserDto: CreateUserDto): Promise<UserResponseDto> {
    // 이메일 중복 확인
    const existing = await this.userRepository.findOne({
      where: { email: createUserDto.email },
    });
    if (existing) {
      throw new ConflictException(
        `이미 사용 중인 이메일입니다: ${createUserDto.email}`,
      );
    }

    // 비밀번호 해싱 후 사용자 생성
    const hashedPassword = await this.hashPassword(createUserDto.password);

    const user = this.userRepository.create({
      email: createUserDto.email,
      password: hashedPassword,
      name: createUserDto.name,
    });

    const savedUser = await this.userRepository.save(user);
    return this.toResponseDto(savedUser);
  }

  /**
   * 자격증명 검증 (로그인)
   * 이메일로 사용자를 찾고 비밀번호를 검증한다.
   *
   * @throws UnauthorizedException - 이메일 없음 또는 비밀번호 불일치
   */
  async validateUser(validateDto: ValidateUserDto): Promise<UserResponseDto> {
    const user = await this.userRepository.findOne({
      where: { email: validateDto.email },
    });

    if (!user) {
      // 보안을 위해 "이메일이 없다"는 구체적 정보를 숨긴다
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    const isPasswordValid = await this.verifyPassword(
      user.password,
      validateDto.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }

    return this.toResponseDto(user);
  }
}
