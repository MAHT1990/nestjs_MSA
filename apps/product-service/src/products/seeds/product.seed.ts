/**
 * Product 시드 데이터
 *
 * 용도: 개발 및 학습 환경에서 초기 상품 데이터를 생성한다.
 * 실행: npm run seed:product
 *
 * 주의: synchronize: true 환경에서는 앱 기동 시 테이블이 자동 생성되므로
 *       시드 스크립트 실행 전 서비스를 먼저 한 번 기동하거나,
 *       아래 DataSource 초기화 로직이 테이블 생성을 처리한다.
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Product } from '../entities/product.entity';

const dataSource = new DataSource({
  type: 'better-sqlite3',
  database: process.env.PRODUCT_DB_PATH ?? './data/products.db',
  entities: [Product],
  synchronize: true,
});

const SEED_PRODUCTS: Partial<Product>[] = [
  {
    name: 'NestJS 완벽 가이드 (전자책)',
    description: 'NestJS 10.x 기반 MSA 아키텍처를 처음부터 배우는 전자책.',
    price: 29000,
    stock: 999,
  },
  {
    name: '개발자 기계식 키보드 (청축)',
    description: '타이핑 피드백이 명확한 청축 기계식 키보드. TKL 레이아웃.',
    price: 89000,
    stock: 50,
  },
  {
    name: '에르고노믹 마우스 버티컬',
    description: '손목 부담을 줄여주는 수직형 마우스. 무선/유선 겸용.',
    price: 55000,
    stock: 30,
  },
  {
    name: '모니터 받침대 (높이 조절)',
    description: '책상 위 모니터 높이를 8단계로 조절할 수 있는 알루미늄 스탠드.',
    price: 38000,
    stock: 75,
  },
  {
    name: '노이즈캔슬링 헤드셋',
    description: '집중 개발 환경을 위한 ANC 기능 탑재 오버이어 헤드셋.',
    price: 149000,
    stock: 20,
  },
];

async function seed(): Promise<void> {
  await dataSource.initialize();
  console.log('DataSource 초기화 완료');

  const repo = dataSource.getRepository(Product);

  const existing = await repo.count();
  if (existing > 0) {
    console.log(`이미 ${existing}개의 상품 데이터가 존재합니다. 시드를 건너뜁니다.`);
    await dataSource.destroy();
    return;
  }

  const products = repo.create(SEED_PRODUCTS);
  await repo.save(products);

  console.log(`시드 완료: ${products.length}개 상품이 저장되었습니다.`);
  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('시드 실행 중 오류 발생:', err);
  process.exit(1);
});
