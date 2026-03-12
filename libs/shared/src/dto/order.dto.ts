// Order 관련 공유 DTO
// API Gateway와 Order Service 사이에서 직렬화/역직렬화에 사용된다.

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 주문 항목 DTO (주문 내 개별 상품)
 */
export class OrderItemDto {
  @ApiProperty({ example: 1, description: '상품 ID' })
  productId: number;

  @ApiProperty({ example: 2, description: '주문 수량' })
  quantity: number;

  @ApiPropertyOptional({ example: 29000, description: '주문 시점 단가 (스냅샷)' })
  unitPrice?: number;
}

/**
 * 주문 생성 요청 DTO
 * POST /orders 또는 TCP order.create 메시지 페이로드
 */
export class CreateOrderDto {
  /**
   * userId는 JWT 토큰에서 추출하므로 클라이언트가 직접 전송하지 않는다.
   * Gateway에서 req.user.sub를 주입한다.
   */
  userId: number;

  @ApiProperty({ type: [OrderItemDto], description: '주문 상품 목록' })
  items: OrderItemDto[];
}

/**
 * 주문 상태 열거형
 * PENDING: 결제 대기 / CONFIRMED: 결제 완료 / CANCELLED: 취소 / DELIVERED: 배송 완료
 */
export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  DELIVERED = 'DELIVERED',
}

/**
 * 주문 상태 수정 DTO
 */
export class UpdateOrderDto {
  @ApiPropertyOptional({ enum: OrderStatus, description: '변경할 주문 상태' })
  status?: OrderStatus;
}

/**
 * 주문 응답 DTO
 */
export class OrderResponseDto {
  @ApiProperty({ example: 1, description: '주문 ID' })
  id: number;

  @ApiProperty({ example: 1, description: '주문한 사용자 ID' })
  userId: number;

  @ApiProperty({ type: [OrderItemDto], description: '주문 상품 목록' })
  items: OrderItemDto[];

  @ApiProperty({ example: 58000, description: '총 결제 금액' })
  totalPrice: number;

  @ApiProperty({ enum: OrderStatus, description: '주문 상태' })
  status: OrderStatus;

  @ApiProperty({ description: '주문일' })
  createdAt: Date;

  @ApiProperty({ description: '수정일' })
  updatedAt: Date;
}

/**
 * order.created Redis 이벤트 페이로드
 * Order Service → Redis → Product Service (재고 차감)
 */
export class OrderCreatedEventDto {
  orderId: number;
  userId: number;
  items: OrderItemDto[];
}
