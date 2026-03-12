import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Order } from './order.entity';

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Order;

  @Index()
  @Column({ type: 'int' })
  orderId: number;

  /**
   * MSA: product-service의 Product.id를 참조하지만 FK 제약은 없다.
   */
  @Column({ type: 'int' })
  productId: number;

  /**
   * 주문 시점의 상품명을 스냅샷으로 저장한다.
   * product-service에서 상품명이 변경되더라도 주문 이력이 보존된다.
   */
  @Column({ type: 'varchar', length: 255 })
  productName: string;

  @Column({ type: 'int' })
  quantity: number;

  /**
   * 주문 시점의 단가를 스냅샷으로 저장한다.
   */
  @Column({ type: 'decimal', precision: 10, scale: 2 })
  price: number;
}
