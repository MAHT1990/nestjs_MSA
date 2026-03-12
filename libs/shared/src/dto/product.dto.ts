// Product 관련 공유 DTO
// API Gateway와 Product Service 사이에서 직렬화/역직렬화에 사용된다.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 상품 등록 요청 DTO
 * POST /products 또는 TCP product.create 메시지 페이로드
 */
export class CreateProductDto {
  @ApiProperty({ example: 'NestJS 완벽 가이드', description: '상품명' })
  name: string;

  @ApiPropertyOptional({ example: 'NestJS를 처음부터 배우는 교재', description: '상품 설명' })
  description?: string;

  @ApiProperty({ example: 29000, description: '가격 (원)' })
  price: number;

  @ApiProperty({ example: 100, description: '재고 수량' })
  stock: number;
}

/**
 * 상품 정보 수정 요청 DTO
 * TCP product.update 메시지 페이로드
 */
export class UpdateProductDto {
  @ApiPropertyOptional({ example: '수정된 상품명' })
  name?: string;

  @ApiPropertyOptional({ example: '수정된 상품 설명' })
  description?: string;

  @ApiPropertyOptional({ example: 35000 })
  price?: number;

  @ApiPropertyOptional({ example: 50 })
  stock?: number;
}

/**
 * 재고 확인 요청 DTO
 * Order Service → Product Service TCP product.checkStock 페이로드
 */
export class CheckStockDto {
  @ApiProperty({ example: 1, description: '상품 ID' })
  productId: number;

  @ApiProperty({ example: 2, description: '요청 수량' })
  quantity: number;
}

/**
 * 상품 응답 DTO
 */
export class ProductResponseDto {
  @ApiProperty({ example: 1, description: '상품 ID' })
  id: number;

  @ApiProperty({ example: 'NestJS 완벽 가이드', description: '상품명' })
  name: string;

  @ApiPropertyOptional({ example: 'NestJS를 처음부터 배우는 교재', description: '상품 설명' })
  description: string | null;

  @ApiProperty({ example: 29000, description: '가격 (원)' })
  price: number;

  @ApiProperty({ example: 100, description: '재고 수량' })
  stock: number;

  @ApiProperty({ description: '등록일' })
  createdAt: Date;

  @ApiProperty({ description: '수정일' })
  updatedAt: Date;
}
