/**
 * Orders 프록시 컨트롤러 (API Gateway)
 *
 * [엔드포인트]
 * POST /orders      → 주문 생성 (JWT 필요)
 * GET  /orders      → 내 주문 목록 조회 (JWT 필요)
 * GET  /orders/:id  → 주문 상세 조회 (JWT 필요)
 *
 * [주문 생성 통신 흐름 - 05_tech_spec.md 참고]
 * 1. Client → POST /orders (Bearer JWT)
 * 2. Gateway JwtAuthGuard → req.user.sub = userId 추출
 * 3. Gateway → Order Service TCP create_order (userId 포함)
 * 4. Order Service → Product Service TCP check_stock
 * 5. Order Service → DB 저장
 * 6. Order Service → Redis emit('order.created')
 * 7. Product Service → @EventPattern('order.created') → 재고 차감
 */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseIntPipe,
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
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  SERVICE_TOKENS,
  ORDER_PATTERNS,
  CreateOrderDto,
  OrderResponseDto,
  ServiceResponse,
  JwtPayload,
  OrderItemDto,
} from '@app/shared';

/**
 * 클라이언트에서 받는 주문 생성 요청 바디
 * (userId는 JWT에서 추출하므로 클라이언트가 전송하지 않음)
 */
class CreateOrderRequestBody {
  items: OrderItemDto[];
}

@ApiTags('Orders')
@Controller('orders')
@UseGuards(JwtAuthGuard) // 모든 Orders 엔드포인트는 JWT 인증 필요
@ApiBearerAuth('JWT-auth')
export class OrdersController {
  constructor(
    @Inject(SERVICE_TOKENS.ORDER_SERVICE)
    private readonly orderClient: ClientProxy,
  ) {}

  /**
   * POST /orders
   * 새 주문을 생성한다.
   * JWT에서 userId를 추출하여 order-service로 전달한다.
   */
  @Post()
  @ApiOperation({
    summary: '주문 생성',
    description:
      '상품 목록을 담아 주문을 생성합니다. ' +
      '내부적으로 재고 확인 후 주문이 완료되면 order.created 이벤트가 발행됩니다.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              productId: { type: 'number', example: 1 },
              quantity: { type: 'number', example: 2 },
            },
          },
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: '주문 생성 성공', type: OrderResponseDto })
  @ApiResponse({ status: 400, description: '재고 부족 또는 잘못된 요청' })
  @ApiResponse({ status: 401, description: 'JWT 토큰 없음 또는 만료' })
  async create(
    @Body() body: CreateOrderRequestBody,
    @Request() req: { user: JwtPayload },
  ): Promise<OrderResponseDto> {
    // JWT 페이로드에서 userId를 추출하여 주문 생성 DTO에 포함한다.
    const createOrderDto: CreateOrderDto = {
      userId: parseInt(req.user.sub, 10),
      items: body.items,
    };

    const response = await firstValueFrom<ServiceResponse<OrderResponseDto>>(
      this.orderClient.send(ORDER_PATTERNS.CREATE, createOrderDto),
    );

    if (!response.success || !response.data) {
      throw new HttpException(
        response.error ?? '주문 생성에 실패했습니다.',
        HttpStatus.BAD_REQUEST,
      );
    }

    return response.data;
  }

  /**
   * GET /orders
   * 내 주문 목록을 조회한다.
   * JWT의 userId로 해당 사용자의 주문만 필터링한다.
   */
  @Get()
  @ApiOperation({
    summary: '내 주문 목록 조회',
    description: 'JWT 토큰으로 인증된 사용자의 주문 목록을 반환합니다.',
  })
  @ApiResponse({ status: 200, description: '주문 목록 반환', type: [OrderResponseDto] })
  async findAll(@Request() req: { user: JwtPayload }): Promise<OrderResponseDto[]> {
    const userId = parseInt(req.user.sub, 10);

    const response = await firstValueFrom<ServiceResponse<OrderResponseDto[]>>(
      this.orderClient.send(ORDER_PATTERNS.FIND_BY_USER, { userId }),
    );

    if (!response.success) {
      throw new HttpException(
        response.error ?? '주문 목록 조회에 실패했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    return response.data ?? [];
  }

  /**
   * GET /orders/:id
   * 단일 주문 상세를 조회한다.
   * TODO: 본인 주문 여부 확인 로직 추가
   */
  @Get(':id')
  @ApiOperation({
    summary: '주문 상세 조회',
    description: '주문 ID로 단일 주문의 상세 정보를 조회합니다.',
  })
  @ApiParam({ name: 'id', description: '주문 ID', example: 1 })
  @ApiResponse({ status: 200, description: '주문 정보 반환', type: OrderResponseDto })
  @ApiResponse({ status: 404, description: '주문을 찾을 수 없음' })
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Request() req: { user: JwtPayload },
  ): Promise<OrderResponseDto> {
    const response = await firstValueFrom<ServiceResponse<OrderResponseDto>>(
      this.orderClient.send(ORDER_PATTERNS.FIND_ONE, {
        id,
        userId: parseInt(req.user.sub, 10), // 본인 주문인지 서비스에서 검증
      }),
    );

    if (!response.success || !response.data) {
      throw new HttpException(
        response.error ?? '주문을 찾을 수 없습니다.',
        HttpStatus.NOT_FOUND,
      );
    }

    return response.data;
  }
}
