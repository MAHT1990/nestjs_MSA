/**
 * Products 마이크로서비스 컨트롤러 (Product Service)
 *
 * [역할]
 * TCP @MessagePattern: API Gateway의 동기 요청 처리
 * Redis @EventPattern: Order Service의 비동기 이벤트 처리
 *
 * [@EventPattern() vs @MessagePattern() 차이]
 * - @MessagePattern(): Request-Response 패턴 (TCP)
 *   → 응답값을 반환해야 하며, 발신자는 응답을 기다린다.
 *   → ClientProxy.send(pattern, data) 로 호출
 *
 * - @EventPattern(): Publish-Subscribe 패턴 (Redis Pub/Sub)
 *   → 응답값이 없으며 (fire-and-forget), 여러 구독자에게 전파된다.
 *   → ClientProxy.emit(pattern, data) 로 호출
 *   → 구독 서비스가 다운되어 있어도 발신자는 차단되지 않는다.
 */
import { Controller } from '@nestjs/common';
import { MessagePattern, EventPattern, Payload } from '@nestjs/microservices';
import { ProductsService } from './products.service';
import {
  PRODUCT_PATTERNS,
  EVENT_PATTERNS,
  CreateProductDto,
  CheckStockDto,
  ProductResponseDto,
  PaginationQueryDto,
  ServiceResponse,
  OrderCreatedEventDto,
} from '@app/shared';

@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  /**
   * TCP 패턴: product.findAll
   * 상품 목록 조회 (페이지네이션)
   */
  @MessagePattern(PRODUCT_PATTERNS.FIND_ALL)
  async findAll(
    @Payload() query: PaginationQueryDto,
  ): Promise<ServiceResponse<ProductResponseDto[]>> {
    try {
      const data = await this.productsService.findAll(query);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '상품 목록 조회 실패',
        statusCode: 500,
      };
    }
  }

  /**
   * TCP 패턴: product.findOne
   * 단일 상품 조회
   * @param payload - { id: number }
   */
  @MessagePattern(PRODUCT_PATTERNS.FIND_ONE)
  async findOne(
    @Payload() payload: { id: number },
  ): Promise<ServiceResponse<ProductResponseDto>> {
    try {
      const data = await this.productsService.findOne(payload.id);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '상품을 찾을 수 없습니다.',
        statusCode: 404,
      };
    }
  }

  /**
   * TCP 패턴: product.create
   * 새 상품 등록
   */
  @MessagePattern(PRODUCT_PATTERNS.CREATE)
  async create(
    @Payload() createProductDto: CreateProductDto,
  ): Promise<ServiceResponse<ProductResponseDto>> {
    try {
      const data = await this.productsService.create(createProductDto);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '상품 등록 실패',
        statusCode: 400,
      };
    }
  }

  /**
   * TCP 패턴: product.checkStock
   * Order Service → Product Service 재고 확인 (동기)
   *
   * Order Service가 주문 생성 전에 재고 확인을 위해 호출한다.
   * 재고가 충분하면 true, 부족하면 false를 반환한다.
   */
  @MessagePattern(PRODUCT_PATTERNS.CHECK_STOCK)
  async checkStock(
    @Payload() checkStockDto: CheckStockDto,
  ): Promise<ServiceResponse<boolean>> {
    try {
      const data = await this.productsService.checkStock(checkStockDto);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '재고 확인 실패',
        statusCode: 500,
      };
    }
  }

  /**
   * Redis EventPattern: order.created
   * Order Service가 주문 생성 완료 후 Redis로 발행한 이벤트를 수신한다.
   *
   * [비동기 이벤트 처리 흐름]
   * 1. Order Service → Redis PUBLISH 'order.created' { orderId, userId, items }
   * 2. Product Service → Redis SUBSCRIBE 'order.created' (이미 구독 중)
   * 3. 이 핸들러가 실행되어 각 상품의 재고를 차감한다.
   *
   * 응답값을 반환하지 않는다 (fire-and-forget).
   * Order Service는 이 처리를 기다리지 않으므로 처리 실패 시 보상 트랜잭션이 필요하다.
   * TODO: Saga 패턴 또는 Outbox 패턴으로 eventually consistent 보장
   */
  @EventPattern(EVENT_PATTERNS.ORDER_CREATED)
  async handleOrderCreated(
    @Payload() event: OrderCreatedEventDto,
  ): Promise<void> {
    console.log(
      `[ProductService] order.created 이벤트 수신: orderId=${event.orderId}, ` +
        `items=${JSON.stringify(event.items)}`,
    );

    await this.productsService.deductStockForOrder(event);
  }
}
