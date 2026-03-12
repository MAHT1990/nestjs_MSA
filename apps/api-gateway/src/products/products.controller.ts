/**
 * Products 프록시 컨트롤러 (API Gateway)
 *
 * [엔드포인트]
 * GET  /products     → 상품 목록 조회 (Public)
 * GET  /products/:id → 상품 상세 조회 (Public)
 * POST /products     → 상품 등록 (JWT 필요)
 *
 * [통신 흐름]
 * 모든 요청은 TCP를 통해 product-service의 @MessagePattern으로 전달된다.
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
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  SERVICE_TOKENS,
  PRODUCT_PATTERNS,
  CreateProductDto,
  ProductResponseDto,
  PaginationQueryDto,
  ServiceResponse,
  JwtPayload,
} from '@app/shared';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(
    @Inject(SERVICE_TOKENS.PRODUCT_SERVICE)
    private readonly productClient: ClientProxy,
  ) {}

  /**
   * GET /products
   * 상품 목록을 페이지네이션으로 조회한다. 인증 불필요.
   */
  @Get()
  @ApiOperation({
    summary: '상품 목록 조회',
    description: '등록된 상품 목록을 페이지네이션으로 조회합니다.',
  })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 10 })
  @ApiResponse({
    status: 200,
    description: '상품 목록 반환',
    type: [ProductResponseDto],
  })
  async findAll(@Query() query: PaginationQueryDto): Promise<ProductResponseDto[]> {
    const response = await firstValueFrom<ServiceResponse<ProductResponseDto[]>>(
      this.productClient.send(PRODUCT_PATTERNS.FIND_ALL, query),
    );

    if (!response.success) {
      throw new HttpException(
        response.error ?? '상품 목록 조회에 실패했습니다.',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    return response.data ?? [];
  }

  /**
   * GET /products/:id
   * 단일 상품 상세 정보를 조회한다. 인증 불필요.
   */
  @Get(':id')
  @ApiOperation({
    summary: '상품 상세 조회',
    description: '상품 ID로 단일 상품의 상세 정보를 조회합니다.',
  })
  @ApiParam({ name: 'id', description: '상품 ID', example: 1 })
  @ApiResponse({ status: 200, description: '상품 정보 반환', type: ProductResponseDto })
  @ApiResponse({ status: 404, description: '상품을 찾을 수 없음' })
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<ProductResponseDto> {
    const response = await firstValueFrom<ServiceResponse<ProductResponseDto>>(
      this.productClient.send(PRODUCT_PATTERNS.FIND_ONE, { id }),
    );

    if (!response.success || !response.data) {
      throw new HttpException(
        response.error ?? '상품을 찾을 수 없습니다.',
        HttpStatus.NOT_FOUND,
      );
    }

    return response.data;
  }

  /**
   * POST /products
   * 새 상품을 등록한다. JWT 인증 필요.
   */
  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: '상품 등록',
    description: '새 상품을 등록합니다. JWT 인증이 필요합니다.',
  })
  @ApiResponse({ status: 201, description: '상품 등록 성공', type: ProductResponseDto })
  @ApiResponse({ status: 401, description: 'JWT 토큰 없음 또는 만료' })
  async create(
    @Body() createProductDto: CreateProductDto,
    @Request() req: { user: JwtPayload },
  ): Promise<ProductResponseDto> {
    const response = await firstValueFrom<ServiceResponse<ProductResponseDto>>(
      this.productClient.send(PRODUCT_PATTERNS.CREATE, {
        ...createProductDto,
        // TODO: 판매자 정보 추가 (createdBy: req.user.sub)
      }),
    );

    if (!response.success || !response.data) {
      throw new HttpException(
        response.error ?? '상품 등록에 실패했습니다.',
        HttpStatus.BAD_REQUEST,
      );
    }

    return response.data;
  }
}
