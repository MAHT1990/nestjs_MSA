/**
 * Orders 마이크로서비스 컨트롤러 (Order Service)
 *
 * [역할]
 * API Gateway에서 TCP로 전달된 주문 관련 요청을 처리한다.
 *
 * [TCP 통신 흐름]
 * Gateway: this.orderClient.send(ORDER_PATTERNS.CREATE, payload)
 *     ↓ TCP 직렬화
 * Order Service: @MessagePattern(ORDER_PATTERNS.CREATE) create(@Payload() data)
 *     ↓ OrdersService.create()
 *     ↓ TCP 역직렬화
 * Gateway: firstValueFrom(observable) → OrderResponseDto
 */
import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { OrdersService } from './orders.service';
import {
  ORDER_PATTERNS,
  CreateOrderDto,
  OrderResponseDto,
  ServiceResponse,
} from '@app/shared';

@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  /**
   * TCP 패턴: order.create
   * 새 주문을 생성한다.
   * Gateway에서 JWT 페이로드의 userId를 포함하여 전달한다.
   */
  @MessagePattern(ORDER_PATTERNS.CREATE)
  async create(
    @Payload() createOrderDto: CreateOrderDto,
  ): Promise<ServiceResponse<OrderResponseDto>> {
    try {
      const data = await this.ordersService.create(createOrderDto);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '주문 생성 실패',
        statusCode: 400,
      };
    }
  }

  /**
   * TCP 패턴: order.findByUser
   * 특정 사용자의 주문 목록을 조회한다.
   * @param payload - { userId: number }
   */
  @MessagePattern(ORDER_PATTERNS.FIND_BY_USER)
  async findByUser(
    @Payload() payload: { userId: number },
  ): Promise<ServiceResponse<OrderResponseDto[]>> {
    try {
      const data = await this.ordersService.findByUser(payload.userId);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '주문 목록 조회 실패',
        statusCode: 500,
      };
    }
  }

  /**
   * TCP 패턴: order.findOne
   * 단일 주문 상세를 조회한다.
   * userId를 함께 전달하여 본인 주문 여부를 검증한다.
   * @param payload - { id: number, userId: number }
   */
  @MessagePattern(ORDER_PATTERNS.FIND_ONE)
  async findOne(
    @Payload() payload: { id: number; userId: number },
  ): Promise<ServiceResponse<OrderResponseDto>> {
    try {
      const data = await this.ordersService.findOne(payload.id, payload.userId);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '주문을 찾을 수 없습니다.',
        statusCode: 404,
      };
    }
  }
}
