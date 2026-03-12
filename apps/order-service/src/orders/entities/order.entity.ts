import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { OrderItem } from './order-item.entity';

/**
 * OrderStatus 값은 libs/shared/src/dto/order.dto.ts의 OrderStatus 열거형과 동일하게 유지한다.
 * 두 열거형을 별도로 선언하는 이유: order-service Entity는 @nestjs/swagger 의존성 없이
 * typeorm 데코레이터만으로 독립적으로 동작해야 하기 때문이다.
 */
export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  DELIVERED = 'DELIVERED',
}

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn()
  id: number;

  /**
   * MSA: user-service의 User.id를 참조하지만 FK 제약은 없다.
   * 서비스 간 데이터 정합성은 애플리케이션 레이어에서 보장한다.
   */
  @Index()
  @Column({ type: 'int' })
  userId: number;

  @Column({
    type: 'varchar',
    length: 20,
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status: OrderStatus;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  totalAmount: number;

  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,
    eager: true,
  })
  items: OrderItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
