/**
 * User Service 루트 모듈
 * 사용자 CRUD 및 인증(자격증명 검증) 기능을 담당한다.
 */
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './users/entities/user.entity';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: process.env.USER_DB_PATH ?? './data/users.db',
      entities: [User],
      /**
       * 학습/개발 환경에서 스키마 변경 사항을 자동으로 반영한다.
       * 프로덕션에서는 synchronize: false 로 전환하고 마이그레이션을 사용해야 한다.
       */
      synchronize: true,
    }),
    UsersModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
