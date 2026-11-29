/**
 * Nghiệp vụ sản phẩm: chặn trùng SKU, kiểm tra nhóm hàng và ĐVT tồn tại, bắt buộc
 * ĐVT cơ bản nằm trong danh sách quy đổi với hệ số bằng 1, và thay cấu hình ĐVT
 * trong một transaction để không để lại dữ liệu dở dang.
 */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Category } from '../../entities/category.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { Unit } from '../../entities/unit.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { ProductUnitDto } from './dto/product-unit.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: QueryProductsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .leftJoinAndSelect('product.productUnits', 'productUnit')
      .leftJoinAndSelect('productUnit.unit', 'unit')
      .orderBy('product.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search) {
      qb.andWhere('(product.name LIKE :search OR product.sku LIKE :search)', {
        search: `%${query.search}%`,
      });
    }
    if (query.categoryId) {
      qb.andWhere('product.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('product.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: {
        category: true,
        baseUnit: true,
        productUnits: { unit: true },
      },
    });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }
    return product;
  }

  /**
   * Tạo sản phẩm và danh sách quy đổi ĐVT cùng mức giá cho từng ĐVT.
   * Ngăn trùng mã SKU, xác thực danh mục và ĐVT cơ bản, đồng thời bắt buộc
   * ĐVT cơ bản xuất hiện trong danh sách cấu hình với hệ số quy đổi bằng 1.
   */
  async create(dto: CreateProductDto) {
    const exists = await this.productRepository.findOne({
      where: { sku: dto.sku },
    });
    if (exists) {
      throw new ConflictException('Mã SKU đã tồn tại');
    }

    await this.validateCategory(dto.categoryId);
    await this.validateBaseUnit(dto.baseUnitId);
    await this.validateUnits(dto.baseUnitId, dto.units);

    const product = this.productRepository.create({
      sku: dto.sku,
      name: dto.name,
      categoryId: dto.categoryId,
      baseUnitId: dto.baseUnitId,
      isActive: dto.isActive ?? true,
      productUnits: dto.units.map((unit) =>
        this.productUnitRepository.create({
          unitId: unit.unitId,
          factor: unit.factor,
          price: unit.price,
        }),
      ),
    });

    await this.productRepository.save(product);
    return this.findOne(product.id);
  }

  async update(id: number, dto: UpdateProductDto) {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    if (dto.sku && dto.sku !== product.sku) {
      const exists = await this.productRepository.findOne({
        where: { sku: dto.sku },
      });
      if (exists) {
        throw new ConflictException('Mã SKU đã tồn tại');
      }
    }

    if (dto.categoryId) {
      await this.validateCategory(dto.categoryId);
    }

    const baseUnitId = dto.baseUnitId ?? product.baseUnitId;
    if (dto.baseUnitId && dto.baseUnitId !== product.baseUnitId) {
      await this.validateBaseUnit(dto.baseUnitId);
      if (!dto.units) {
        throw new BadRequestException(
          'Khi đổi đơn vị cơ bản phải gửi kèm danh sách đơn vị tính',
        );
      }
    }

    if (dto.units) {
      await this.validateUnits(baseUnitId, dto.units);
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.update(Product, id, {
        sku: dto.sku ?? product.sku,
        name: dto.name ?? product.name,
        categoryId: dto.categoryId ?? product.categoryId,
        baseUnitId,
        isActive: dto.isActive ?? product.isActive,
      });

      if (dto.units) {
        await manager.delete(ProductUnit, { productId: id });
        const newUnits = dto.units.map((unit) =>
          manager.create(ProductUnit, {
            productId: id,
            unitId: unit.unitId,
            factor: unit.factor,
            price: unit.price,
          }),
        );
        await manager.save(ProductUnit, newUnits);
      }
    });

    return this.findOne(id);
  }

  async remove(id: number) {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException('Không tìm thấy sản phẩm');
    }

    product.isActive = false;
    await this.productRepository.save(product);
    return { message: 'Đã ngừng kinh doanh sản phẩm' };
  }

  private async validateCategory(categoryId: number) {
    const category = await this.categoryRepository.findOne({
      where: { id: categoryId },
    });
    if (!category) {
      throw new BadRequestException('Nhóm hàng không hợp lệ');
    }
  }

  private async validateBaseUnit(baseUnitId: number) {
    const unit = await this.unitRepository.findOne({
      where: { id: baseUnitId },
    });
    if (!unit) {
      throw new BadRequestException('Đơn vị cơ bản không hợp lệ');
    }
  }

  private async validateUnits(baseUnitId: number, units: ProductUnitDto[]) {
    const unitIds = units.map((unit) => unit.unitId);
    const uniqueIds = new Set(unitIds);
    if (uniqueIds.size !== unitIds.length) {
      throw new BadRequestException('Danh sách đơn vị tính bị trùng');
    }

    const existingCount = await this.unitRepository.count({
      where: { id: In(unitIds) },
    });
    if (existingCount !== uniqueIds.size) {
      throw new BadRequestException('Có đơn vị tính không tồn tại');
    }

    const baseUnit = units.find((unit) => unit.unitId === baseUnitId);
    if (!baseUnit) {
      throw new BadRequestException(
        'Danh sách đơn vị tính phải bao gồm đơn vị cơ bản',
      );
    }
    if (baseUnit.factor !== 1) {
      throw new BadRequestException('Đơn vị cơ bản phải có hệ số quy đổi bằng 1');
    }
  }
}
