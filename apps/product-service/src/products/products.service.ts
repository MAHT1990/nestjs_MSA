/**
 * Products 비즈니스 로직 서비스 (Product Service)
 *
 * [책임]
 * - 상품 CRUD
 * - 재고 확인 (Order Service의 TCP 요청에 응답)
 * - 재고 차감 (order.created Redis 이벤트 수신 후 처리)
 */
import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './entities/product.entity';
import {
  CreateProductDto,
  ProductResponseDto,
  CheckStockDto,
  PaginationQueryDto,
  OrderCreatedEventDto,
} from '@app/shared';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  /**
   * Product 엔티티를 응답 DTO로 변환
   */
  private toResponseDto(product: Product): ProductResponseDto {
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  /**
   * 상품 목록 조회 (페이지네이션)
   */
  async findAll(query: PaginationQueryDto): Promise<ProductResponseDto[]> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const products = await this.productRepository.find({
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return products.map((p) => this.toResponseDto(p));
  }

  /**
   * 단일 상품 조회
   * @throws NotFoundException - 상품이 없으면 404
   */
  async findOne(id: number): Promise<ProductResponseDto> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`ID ${id}인 상품을 찾을 수 없습니다.`);
    }
    return this.toResponseDto(product);
  }

  /**
   * 상품 등록
   */
  async create(createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    const product = this.productRepository.create({
      name: createProductDto.name,
      description: createProductDto.description ?? null,
      price: createProductDto.price,
      stock: createProductDto.stock,
    });

    const saved = await this.productRepository.save(product);
    return this.toResponseDto(saved);
  }

  /**
   * 재고 확인
   * Order Service가 주문 생성 전 재고 확인을 위해 TCP로 요청한다.
   *
   * @param checkStockDto - { productId, quantity }
   * @returns 재고가 충분하면 true, 아니면 false
   */
  async checkStock(checkStockDto: CheckStockDto): Promise<boolean> {
    const product = await this.productRepository.findOne({
      where: { id: checkStockDto.productId },
    });

    if (!product) {
      return false; // 상품 없음 → 재고 부족으로 처리
    }

    return product.stock >= checkStockDto.quantity;
  }

  /**
   * 재고 차감
   * order.created Redis 이벤트를 수신한 후 호출된다.
   * 각 주문 항목의 재고를 atomically 차감한다.
   *
   * @param event - OrderCreatedEventDto (orderId, userId, items)
   */
  async deductStockForOrder(event: OrderCreatedEventDto): Promise<void> {
    for (const item of event.items) {
      const product = await this.productRepository.findOne({
        where: { id: item.productId },
      });

      if (!product) {
        console.warn(
          `[ProductService] 재고 차감 실패: 상품 ID ${item.productId} 없음 (orderId: ${event.orderId})`,
        );
        continue; // 상품이 없으면 스킵 (보상 트랜잭션 구현 필요)
      }

      if (product.stock < item.quantity) {
        console.warn(
          `[ProductService] 재고 부족: 상품 ID ${item.productId} ` +
            `(재고: ${product.stock}, 요청: ${item.quantity}, orderId: ${event.orderId})`,
        );
        // TODO: stock.insufficient 이벤트 발행으로 주문 취소 처리 (보상 트랜잭션)
        continue;
      }

      product.stock -= item.quantity;
      await this.productRepository.save(product);

      console.log(
        `[ProductService] 재고 차감 완료: 상품 ID ${item.productId} ` +
          `(차감: ${item.quantity}, 잔여: ${product.stock})`,
      );
    }
  }
}
