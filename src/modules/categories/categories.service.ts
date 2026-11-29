/**
 * Nghiệp vụ nhóm hàng: chặn trùng tên, đếm số sản phẩm thuộc nhóm khi liệt kê và
 * không cho xoá nhóm còn sản phẩm trực thuộc.
 */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../../entities/category.entity';
import { Product } from '../../entities/product.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { QueryCategoriesDto } from './dto/query-categories.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepository: Repository<Category>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
  ) {}

  async findAll(query: QueryCategoriesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.categoryRepository
      .createQueryBuilder('category')
      .loadRelationCountAndMap('category.productCount', 'category.products')
      .orderBy('category.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search) {
      qb.andWhere('category.name LIKE :search', {
        search: `%${query.search}%`,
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
    const category = await this.categoryRepository.findOne({
      where: { id },
    });
    if (!category) {
      throw new NotFoundException('Không tìm thấy nhóm hàng');
    }
    return category;
  }

  async create(dto: CreateCategoryDto) {
    const exists = await this.categoryRepository.findOne({
      where: { name: dto.name },
    });
    if (exists) {
      throw new ConflictException('Tên nhóm hàng đã tồn tại');
    }

    const category = this.categoryRepository.create(dto);
    return this.categoryRepository.save(category);
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.findOne(id);

    if (dto.name && dto.name !== category.name) {
      const exists = await this.categoryRepository.findOne({
        where: { name: dto.name },
      });
      if (exists) {
        throw new ConflictException('Tên nhóm hàng đã tồn tại');
      }
    }

    Object.assign(category, dto);
    return this.categoryRepository.save(category);
  }

  async remove(id: number) {
    const category = await this.findOne(id);
    const productCount = await this.productRepository.count({
      where: { categoryId: id },
    });
    if (productCount > 0) {
      throw new BadRequestException(
        `Không thể xoá: còn ${productCount} sản phẩm thuộc nhóm này`,
      );
    }

    await this.categoryRepository.remove(category);
    return { message: 'Đã xoá nhóm hàng' };
  }
}
