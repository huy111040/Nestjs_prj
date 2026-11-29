/**
 * Nghiệp vụ đơn vị tính: chặn trùng tên và không cho xoá ĐVT đang được cấu hình
 * cho sản phẩm (bảng product_units).
 */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Unit } from '../../entities/unit.entity';
import { CreateUnitDto } from './dto/create-unit.dto';
import { QueryUnitsDto } from './dto/query-units.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Injectable()
export class UnitsService {
  constructor(
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
  ) {}

  async findAll(query: QueryUnitsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.unitRepository
      .createQueryBuilder('unit')
      .orderBy('unit.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search) {
      qb.andWhere('unit.name LIKE :search', { search: `%${query.search}%` });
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
    const unit = await this.unitRepository.findOne({ where: { id } });
    if (!unit) {
      throw new NotFoundException('Không tìm thấy đơn vị tính');
    }
    return unit;
  }

  async create(dto: CreateUnitDto) {
    const exists = await this.unitRepository.findOne({
      where: { name: dto.name },
    });
    if (exists) {
      throw new ConflictException('Tên đơn vị tính đã tồn tại');
    }

    const unit = this.unitRepository.create(dto);
    return this.unitRepository.save(unit);
  }

  async update(id: number, dto: UpdateUnitDto) {
    const unit = await this.findOne(id);

    if (dto.name && dto.name !== unit.name) {
      const exists = await this.unitRepository.findOne({
        where: { name: dto.name },
      });
      if (exists) {
        throw new ConflictException('Tên đơn vị tính đã tồn tại');
      }
    }

    Object.assign(unit, dto);
    return this.unitRepository.save(unit);
  }

  async remove(id: number) {
    const unit = await this.findOne(id);
    const used = await this.productUnitRepository.count({
      where: { unitId: id },
    });
    if (used > 0) {
      throw new BadRequestException(
        `Không thể xoá: đơn vị này đang được ${used} cấu hình sản phẩm sử dụng`,
      );
    }

    await this.unitRepository.remove(unit);
    return { message: 'Đã xoá đơn vị tính' };
  }
}
