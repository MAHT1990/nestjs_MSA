/**
 * Orders 비즈니스 로직 서비스 (Order Service)
 *
 * [주문 생성 시나리오 상세]
 * 1. Gateway → TCP order.create { userId, items }
 * 2. OrdersService.create() 실행
 *    a. 각 상품에 대해 Product Service TCP check_stock 호출 (동기)
 *    b. 재고 부족 시 BadRequestException 발생 → 주문 실패
 *    c. Product Service에서 상품 상세 정보 조회 (단가, 상품명 스냅샷용)
 *    d. 총 금액 계산
 *    e. Order + OrderItem DB 저장
 *    f. Redis emit('order.created') → Product Service가 구독하여 재고 차감
 * 3. 생성된 주문 반환
 *
 * [Product Service TCP 호출이 필요한 이유]
 * Order Service는 상품 정보(단가, 상품명)에 직접 접근할 수 없다 (Database-per-Service).
 * TCP check_stock으로 재고 확인 + find_one으로 단가/상품명을 조회한다.
 */
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Inject,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import {
  SERVICE_TOKENS,
  PRODUCT_PATTERNS,
  EVENT_PATTERNS,
  CreateOrderDto,
  OrderResponseDto,
  OrderItemDto,
  ProductResponseDto,
  ServiceResponse,
  OrderCreatedEventDto,
} from '@app/shared';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    /**
     * Product Service TCP 클라이언트
     * 재고 확인 및 상품 정보 조회에 사용한다.
     */
    @Inject(SERVICE_TOKENS.PRODUCT_SERVICE)
    private readonly productClient: ClientProxy,

    /**
     * Redis 이벤트 발행 클라이언트
     * order.created 이벤트를 Product Service에 발행한다.
     *
     * [주의] TCP 클라이언트와 Redis 클라이언트를 별도로 등록해야 한다.
     * 같은 SERVICE_TOKENS.PRODUCT_SERVICE 토큰을 사용하면 충돌이 발생한다.
     * 이 프로젝트에서는 'REDIS_EVENT_BUS' 토큰을 별도로 사용한다.
     */
    @Inject('REDIS_EVENT_BUS')
    private readonly redisClient: ClientProxy,
  ) {}

  /**
   * Order 엔티티를 응답 DTO로 변환
   */
  private toResponseDto(order: Order): OrderResponseDto {
    return {
      id: order.id,
      userId: order.userId,
      items: order.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.price,
      })),
      totalPrice: order.totalAmount,
      status: order.status as unknown as import('@app/shared').OrderStatus,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  /**
   * 주문 생성
   *
   * [통신 흐름]
   * 1. Product Service TCP → 재고 확인 (동기)
   * 2. Product Service TCP → 상품 상세 조회 (단가, 이름 스냅샷용, 동기)
   * 3. DB 저장
   * 4. Redis → order.created 이벤트 발행 (비동기, fire-and-forget)
   */
  async create(createOrderDto: CreateOrderDto): Promise<OrderResponseDto> {
    const { userId, items } = createOrderDto;

    // 1. 각 상품 재고 확인 + 상품 정보 수집
    const orderItemsData: {
      productId: number;
      productName: string;
      quantity: number;
      unitPrice: number;
    }[] = [];

    let totalAmount = 0;

    for (const item of items) {
      // 재고 확인 (동기 TCP)
      const stockResponse = await firstValueFrom<ServiceResponse<boolean>>(
        this.productClient.send(PRODUCT_PATTERNS.CHECK_STOCK, {
          productId: item.productId,
          quantity: item.quantity,
        }),
      );

      if (!stockResponse.success || !stockResponse.data) {
        throw new BadRequestException(
          `상품 ID ${item.productId}의 재고가 부족합니다.`,
        );
      }

      // 상품 상세 조회 (단가, 이름 스냅샷용)
      const productResponse = await firstValueFrom<ServiceResponse<ProductResponseDto>>(
        this.productClient.send(PRODUCT_PATTERNS.FIND_ONE, { id: item.productId }),
      );

      if (!productResponse.success || !productResponse.data) {
        throw new BadRequestException(
          `상품 ID ${item.productId}를 찾을 수 없습니다.`,
        );
      }

      const product = productResponse.data;
      const lineTotal = product.price * item.quantity;
      totalAmount += lineTotal;

      orderItemsData.push({
        productId: item.productId,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
      });
    }

    // 2. Order 엔티티 생성 및 저장
    const order = this.orderRepository.create({
      userId,
      status: OrderStatus.PENDING,
      totalAmount,
      items: orderItemsData.map((d) =>
        this.orderItemRepository.create({
          productId: d.productId,
          productName: d.productName,
          quantity: d.quantity,
          price: d.unitPrice,
        }),
      ),
    });

    const savedOrder = await this.orderRepository.save(order);

    // 3. Redis로 order.created 이벤트 발행 (비동기, fire-and-forget)
    // emit()은 응답을 기다리지 않으므로 await 없이 사용해도 되지만,
    // Observable을 즉시 구독하기 위해 firstValueFrom을 사용한다.
    const eventPayload: OrderCreatedEventDto = {
      orderId: savedOrder.id,
      userId: savedOrder.userId,
      items: orderItemsData.map((d) => ({
        productId: d.productId,
        quantity: d.quantity,
        unitPrice: d.unitPrice,
      })),
    };

    // emit()은 fire-and-forget: 실패해도 예외를 던지지 않는다.
    // 재고 차감은 Product Service에서 비동기로 처리된다.
    this.redisClient.emit(EVENT_PATTERNS.ORDER_CREATED, eventPayload);

    console.log(
      `[OrderService] order.created 이벤트 발행: orderId=${savedOrder.id}`,
    );

    return this.toResponseDto(savedOrder);
  }

  /**
   * 특정 사용자의 주문 목록 조회
   */
  async findByUser(userId: number): Promise<OrderResponseDto[]> {
    const orders = await this.orderRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
    return orders.map((o) => this.toResponseDto(o));
  }

  /**
   * 단일 주문 조회
   * userId 검증: 본인의 주문인지 확인 (TODO: 관리자 권한 예외 처리)
   *
   * @throws NotFoundException - 주문이 없거나 본인 주문이 아닌 경우
   */
  async findOne(id: number, userId: number): Promise<OrderResponseDto> {
    const order = await this.orderRepository.findOne({ where: { id } });

    if (!order) {
      throw new NotFoundException(`ID ${id}인 주문을 찾을 수 없습니다.`);
    }

    // 본인 주문인지 확인
    if (order.userId !== userId) {
      throw new NotFoundException(`ID ${id}인 주문을 찾을 수 없습니다.`);
      // NOTE: 실제로는 ForbiddenException이 적절하지만,
      // 다른 사용자의 주문 존재 여부를 노출하지 않기 위해 NotFoundException을 사용한다.
    }

    return this.toResponseDto(order);
  }
}
