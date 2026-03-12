// 공통 페이지네이션 DTO

import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';

/**
 * 페이지네이션 쿼리 파라미터 DTO
 * GET /products?page=1&limit=10 형태로 사용
 */
export class PaginationQueryDto {
  @ApiPropertyOptional({ example: 1, description: '페이지 번호 (1부터 시작)', default: 1 })
  page?: number = 1;

  @ApiPropertyOptional({ example: 10, description: '페이지당 항목 수', default: 10 })
  limit?: number = 10;
}

/**
 * 페이지네이션 응답 DTO
 * 제네릭 타입 T로 데이터 배열을 감싼다.
 */
export class PaginatedResponseDto<T> {
  @ApiProperty({ isArray: true, description: '데이터 목록' })
  data: T[] = [];

  @ApiProperty({ example: 100, description: '전체 항목 수' })
  total: number = 0;

  @ApiProperty({ example: 1, description: '현재 페이지' })
  page: number = 1;

  @ApiProperty({ example: 10, description: '페이지당 항목 수' })
  limit: number = 10;

  @ApiProperty({ example: 10, description: '전체 페이지 수' })
  totalPages: number = 0;
}
