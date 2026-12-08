/**
 * Quy tắc phục vụ kho: ADMIN định nghĩa rule (kho nào phục vụ cửa hàng nào,
 * hiệu lực theo thời gian & ưu tiên). `resolveForRequisition` là nơi duy nhất
 * quyết định kho xuất lúc lập đề nghị:
 *
 *   ADMIN truyền warehouseId  → dùng kho đó (đã validate active/WAREHOUSE)
 *   rule đang hiệu lực        → dùng kho của rule có priority cao nhất
 *   không có rule             → fallback locations.warehouse_id (tương thích cũ)
 *
 * Kết quả luôn được snapshot vào requisition.warehouseId — chứng từ cũ không
 * bị đổi khi ADMIN sửa rule, nên QL kho vẫn truy vết đúng kho gốc.
 */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  requireActiveWarehouse,
} from '../../common/warehouse/warehouse-scope';
import { LocationType } from '../../common/enums/location-type.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { StoreWarehouseRule } from '../../entities/store-warehouse-rule.entity';
import { CreateWarehouseRuleDto } from './dto/create-warehouse-rule.dto';
import { QueryWarehouseRulesDto } from './dto/query-warehouse-rules.dto';
import { UpdateWarehouseRuleDto } from './dto/update-warehouse-rule.dto';

@Injectable()
export class WarehouseRulesService {
  constructor(
    @InjectRepository(StoreWarehouseRule)
    private readonly ruleRepository: Repository<StoreWarehouseRule>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
  ) {}

  async findAll(query: QueryWarehouseRulesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const qb = this.ruleRepository
      .createQueryBuilder('rule')
      .leftJoinAndSelect('rule.store', 'store')
      .leftJoinAndSelect('rule.warehouse', 'warehouse')
      .orderBy('rule.priority', 'DESC')
      .addOrderBy('rule.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);
    if (query.storeId !== undefined) {
      qb.andWhere('rule.storeId = :storeId', { storeId: query.storeId });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('rule.isActive = :isActive', { isActive: query.isActive });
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

  async create(dto: CreateWarehouseRuleDto) {
    await this.assertTargets(dto.storeId, dto.warehouseId);
    const duplicate = await this.ruleRepository.findOne({
      where: { storeId: dto.storeId, warehouseId: dto.warehouseId },
    });
    if (duplicate) {
      throw new ConflictException(
        'Quy tắc cho cặp cửa hàng - kho này đã tồn tại',
      );
    }
    const rule = this.ruleRepository.create({
      storeId: dto.storeId,
      warehouseId: dto.warehouseId,
      priority: dto.priority ?? 0,
      validFrom: dto.validFrom ? new Date(dto.validFrom) : null,
      validTo: dto.validTo ? new Date(dto.validTo) : null,
      isActive: dto.isActive ?? true,
      note: dto.note,
    });
    return this.ruleRepository.save(rule);
  }

  async update(id: number, dto: UpdateWarehouseRuleDto) {
    const rule = await this.ruleRepository.findOne({ where: { id } });
    if (!rule) {
      throw new NotFoundException('Không tìm thấy quy tắc phục vụ');
    }
    await this.assertTargets(
      dto.storeId ?? rule.storeId,
      dto.warehouseId ?? rule.warehouseId,
    );
    Object.assign(rule, dto);
    if (dto.validFrom !== undefined) {
      rule.validFrom = new Date(dto.validFrom);
    }
    if (dto.validTo !== undefined) {
      rule.validTo = new Date(dto.validTo);
    }
    return this.ruleRepository.save(rule);
  }

  async remove(id: number) {
    const result = await this.ruleRepository.delete({ id });
    if (!result.affected) {
      throw new NotFoundException('Không tìm thấy quy tắc phục vụ');
    }
    return { message: 'Đã xoá quy tắc phục vụ' };
  }

  /**
   * Chọn kho phục vụ cho đề nghị. Không bao giờ chọn "kho đầu tiên": nguồn id
   * là override của ADMIN, rule đang hiệu lực, hoặc cột warehouse_id của store.
   */
  async resolveForRequisition(
    storeId: number,
    user: AuthUser,
    requestedWarehouseId?: number,
  ): Promise<Location> {
    if (requestedWarehouseId !== undefined && user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Chỉ ADMIN được chọn kho khi lập đề nghị',
      );
    }
    if (requestedWarehouseId !== undefined) {
      return requireActiveWarehouse(
        this.locationRepository,
        requestedWarehouseId,
      );
    }

    const now = new Date();
    const rule = await this.ruleRepository
      .createQueryBuilder('rule')
      .where('rule.storeId = :storeId', { storeId })
      .andWhere('rule.isActive = :isActive', { isActive: true })
      .andWhere('(rule.validFrom IS NULL OR rule.validFrom <= :now)', { now })
      .andWhere('(rule.validTo IS NULL OR rule.validTo >= :now)', { now })
      .orderBy('rule.priority', 'DESC')
      .addOrderBy('rule.id', 'DESC')
      .getOne();
    if (rule) {
      return requireActiveWarehouse(this.locationRepository, rule.warehouseId);
    }

    const store = await this.locationRepository.findOne({
      where: { id: storeId },
    });
    if (!store?.warehouseId) {
      throw new BadRequestException('Cửa hàng chưa được gán kho phục vụ');
    }
    // Giữ đúng hành vi cũ: fallback chỉ cần có warehouse_id; việc kiểm tra
    // kho active vẫn được resolveWarehouseForWrite thực hiện lúc tạo phiếu xuất.
    const warehouse = await this.locationRepository.findOne({
      where: { id: store.warehouseId },
    });
    if (!warehouse) {
      throw new BadRequestException('Kho không tồn tại');
    }
    return warehouse;
  }

  private async assertTargets(storeId: number, warehouseId: number) {
    const store = await this.locationRepository.findOne({
      where: { id: storeId },
    });
    if (!store || store.type !== LocationType.STORE) {
      throw new BadRequestException('Cửa hàng không hợp lệ');
    }
    await requireActiveWarehouse(this.locationRepository, warehouseId);
  }
}
