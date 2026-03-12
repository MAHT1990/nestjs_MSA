# Entity / Database 컨벤션

## 개요

이 프로젝트는 **Database-per-Service** 패턴을 적용한다. 각 마이크로서비스는 독립된 SQLite 파일을 소유하며, TypeORM으로 엔티티를 정의한다. 서비스 간 FK 제약은 없고, 외래 ID는 단순 값으로 저장한다.

## 구조

```
apps/
├── user-service/src/users/entities/
│   └── user.entity.ts                    # users.db
├── product-service/src/products/entities/
│   └── product.entity.ts                 # products.db
└── order-service/src/orders/entities/
    ├── order.entity.ts                   # orders.db
    └── order-item.entity.ts              # orders.db (같은 DB)

DB 파일 매핑:
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  users.db    │  │ products.db  │  │  orders.db   │
│  [User]      │  │ [Product]    │  │ [Order]      │
│              │  │              │  │ [OrderItem]  │
└──────────────┘  └──────────────┘  └──────────────┘
  user-service     product-service    order-service
```

## 사용 패턴

### TypeORM 설정 (App Module)

```typescript
// apps/user-service/src/app.module.ts
TypeOrmModule.forRoot({
  type: 'better-sqlite3',
  database: process.env.USER_DB_PATH ?? './data/users.db',
  entities: [User],
  synchronize: true,   // 학습용: 엔티티 변경 시 자동 스키마 동기화
})
```

### Entity 정의

```typescript
// apps/user-service/src/users/entities/user.entity.ts
@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column()
  email: string;

  @Column()
  password: string;   // salt:hash 형식

  @Column()
  name: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
```

### Entity 관계 (Order ↔ OrderItem)

같은 서비스 내에서만 FK 관계를 설정한다.

```typescript
// Order → OrderItem: 1:N, cascade, eager
@Entity('orders')
export class Order {
  @OneToMany(() => OrderItem, (item) => item.order, {
    cascade: true,     // Order 저장 시 OrderItem도 함께 저장
    eager: true,       // Order 조회 시 OrderItem 자동 로드
  })
  items: OrderItem[];
}

// OrderItem → Order: N:1
@Entity('order_items')
export class OrderItem {
  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'orderId' })
  order: Order;

  @Column()
  productId: number;      // FK 아님 — Product Service 소유 데이터

  @Column()
  productName: string;    // 주문 시점 스냅샷

  @Column({ type: 'decimal' })
  price: number;          // 주문 시점 스냅샷
}
```

### 스냅샷 필드

OrderItem의 `productName`, `price`는 주문 시점의 상품 정보를 스냅샷으로 저장한다. Product Service에서 상품 정보가 변경되어도 주문 이력이 보존된다.

### Repository 패턴

```typescript
// apps/user-service/src/users/users.module.ts
TypeOrmModule.forFeature([User])    // Repository<User> DI 등록

// apps/user-service/src/users/users.service.ts
@InjectRepository(User)
private readonly userRepository: Repository<User>;

// 조회
const user = await this.userRepository.findOne({ where: { id } });
// 생성
const user = this.userRepository.create({ email, password, name });
const saved = await this.userRepository.save(user);
```

### Seed 데이터

```typescript
// apps/product-service/src/products/seeds/product.seed.ts
// 실행: npm run seed:product
// 5개 샘플 상품 (전자책, 키보드, 마우스, 모니터받침대, 헤드셋)
```

## 엔티티 전체 목록

| 엔티티 | 서비스 | DB 파일 | 주요 필드 |
|---|---|---|---|
| User | user-service | users.db | id, email(unique), password(hashed), name |
| Product | product-service | products.db | id, name, description?, price, stock |
| Order | order-service | orders.db | id, userId(값), status(enum), totalAmount |
| OrderItem | order-service | orders.db | id, orderId(FK), productId(값), productName, quantity, price |

## 주의사항

1. **synchronize: true는 학습 전용**: 프로덕션에서는 반드시 마이그레이션을 사용해야 한다. `synchronize: true`는 스키마를 자동으로 변경하므로 데이터 손실 위험이 있다.
2. **서비스 간 FK 없음**: `Order.userId`, `OrderItem.productId`는 FK가 아닌 단순 숫자 필드이다. 참조 무결성은 애플리케이션 레벨에서 보장한다.
3. **eager: true 성능**: Order 조회 시 항상 OrderItem이 함께 로드된다. 대량 데이터에서는 `eager: false`로 변경 후 명시적 `relations` 옵션을 사용한다.
4. **SQLite 제약**: SQLite는 `decimal` 타입을 실수(float)로 저장한다. 금액 정밀도가 중요한 프로덕션에서는 PostgreSQL/MySQL을 사용한다.
5. **Docker 볼륨**: SQLite 파일은 Docker named volume에 마운트되어 컨테이너 재시작 시에도 데이터가 유지된다.
