/**
 * Users 도메인 모듈 (User Service)
 * TCP MessagePattern 핸들러 컨트롤러와 비즈니스 로직 서비스를 포함한다.
 *
 * [TypeOrmModule.forFeature()]
 * 루트 AppModule에서 TypeOrmModule.forRoot()로 DB 연결을 설정하고,
 * 각 도메인 모듈에서 TypeOrmModule.forFeature([Entity])로 특정 엔티티의
 * Repository를 해당 모듈 스코프에 등록한다.
 *
 * 이렇게 하면 UsersService에서 @InjectRepository(User)로 주입받을 수 있다.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';

@Module({
  imports: [
    /**
     * TypeOrmModule.forFeature([User]):
     * User 엔티티의 Repository를 이 모듈 스코프에 등록한다.
     * @InjectRepository(User)를 통해 서비스에 주입된다.
     */
    TypeOrmModule.forFeature([User]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
