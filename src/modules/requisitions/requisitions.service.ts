/**
 * Nghiệp vụ đề nghị cấp hàng: lấy cửa hàng từ token (không tin dữ liệu client),
 * sinh mã DN + ngày, duyệt có thể giảm số lượng từng dòng và lưu thêm bản quy đổi
 * về ĐVT cơ bản, từ chối kèm lý do.
 *
 * Duyệt đề nghị không tự tạo phiếu xuất - đây là thao tác thủ công có chủ đích để
 * kho kiểm soát số lượng thực xuất.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Like, Repository } from 'typeorm';
import { LocationType } from '../../common/enums/location-type.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { Role } from '../../common/enums/role.enum';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { Requisition } from '../../entities/requisition.entity';
import { ApproveRequisitionDto } from './dto/approve-requisition.dto';
import { CreateRequisitionDto } from './dto/create-requisition.dto';
import { QueryRequisitionsDto } from './dto/query-requisitions.dto';
import { RejectRequisitionDto } from './dto/reject-requisition.dto';

@Injectable()
export class RequisitionsService {
  constructor(
    @InjectRepository(Requisition)
    private readonly requisitionRepository: Repository<Requisition>,
    @InjectRepository(RequisitionItem)
    private readonly itemRepository: Repository<RequisitionItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: QueryRequisitionsDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.requisitionRepository
      .createQueryBuilder('requisition')
      .leftJoinAndSelect('requisition.store', 'store')
      .leftJoinAndSelect('requisition.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .leftJoinAndSelect('item.unit', 'unit')
      .orderBy('requisition.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (user.role === Role.STORE_MANAGER) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      qb.andWhere('requisition.storeId = :storeId', {
        storeId: user.locationId,
      });
    } else if (query.storeId) {
      qb.andWhere('requisition.storeId = :storeId', {
        storeId: query.storeId,
      });
    }

    if (query.status) {
      qb.andWhere('requisition.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('requisition.createdAt >= :from', {
        from: new Date(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('requisition.createdAt <= :to', { to: new Date(query.to) });
    }
    if (query.search) {
      qb.andWhere('(requisition.code LIKE :search OR requisition.note LIKE :search)', {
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

  async findOne(id: number, user: AuthUser) {
    const requisition = await this.requisitionRepository.findOne({
      where: { id },
      relations: {
        store: true,
        items: {
          product: { baseUnit: true, category: true },
          unit: true,
        },
      },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }

    this.assertCanView(requisition, user);
    return requisition;
  }

  /**
   * Tạo đề nghị cấp hàng thuộc cửa hàng đang đăng nhập.
   * Quản lý cửa hàng không thể tự chỉ định cửa hàng khác trong request; cửa hàng
   * được lấy từ locationId của tài khoản để tránh tạo đề nghị sai phạm vi.
   */
  async create(dto: CreateRequisitionDto, user: AuthUser) {
    if (!user.locationId) {
      throw new BadRequestException('Tài khoản chưa được gán cửa hàng');
    }

    const store = await this.locationRepository.findOne({
      where: { id: user.locationId },
    });
    if (!store || store.type !== LocationType.STORE) {
      throw new BadRequestException('Cửa hàng không hợp lệ');
    }

    const preparedItems = await this.prepareItems(dto);

    const requisition = await this.dataSource.transaction(async (manager) => {
      const code = await this.generateCode(manager);
      const entity = manager.create(Requisition, {
        code,
        storeId: store.id,
        note: dto.note,
        createdBy: user.id,
        status: RequisitionStatus.PENDING,
        items: preparedItems.map((item) =>
          manager.create(RequisitionItem, item),
        ),
      });
      return manager.save(entity);
    });

    return this.findOne(requisition.id, user);
  }

  /**
   * Duyệt đề nghị một cấp cho ADMIN hoặc quản lý kho.
   * Số lượng duyệt có thể thấp hơn số lượng yêu cầu và chỉ dòng được duyệt dương
   * mới được dùng làm cơ sở tạo phiếu xuất; bước này không tự tạo phiếu xuất.
   */
  async approve(id: number, dto: ApproveRequisitionDto, user: AuthUser) {
    const requisition = await this.requisitionRepository.findOne({
      where: { id },
      relations: { items: true },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }
    if (requisition.status !== RequisitionStatus.PENDING) {
      throw new BadRequestException('Chỉ duyệt được đề nghị đang chờ duyệt');
    }

    const overrides = new Map(
      (dto.items ?? []).map((item) => [item.itemId, item.approvedQuantity]),
    );

    for (const item of requisition.items) {
      const approved = overrides.get(item.id) ?? item.quantity;
      if (approved < 0 || approved > item.quantity) {
        throw new BadRequestException(
          `Số lượng duyệt của sản phẩm #${item.productId} phải từ 0 đến ${item.quantity}`,
        );
      }

      const productUnit = await this.productUnitRepository.findOne({
        where: { productId: item.productId, unitId: item.unitId },
      });
      if (!productUnit) {
        throw new BadRequestException(
          `Không tìm thấy cấu hình đơn vị của sản phẩm #${item.productId}`,
        );
      }

      item.approvedQuantity = approved;
      item.approvedBaseQuantity = toBaseQuantity(approved, productUnit.factor);
    }

    requisition.status = RequisitionStatus.APPROVED;
    requisition.approvedBy = user.id;
    requisition.approvedAt = new Date();
    requisition.rejectReason = null;
    await this.requisitionRepository.save(requisition);

    return this.findOne(id, user);
  }

  async reject(id: number, dto: RejectRequisitionDto, user: AuthUser) {
    const requisition = await this.requisitionRepository.findOne({
      where: { id },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }
    if (requisition.status !== RequisitionStatus.PENDING) {
      throw new BadRequestException('Chỉ từ chối được đề nghị đang chờ duyệt');
    }

    requisition.status = RequisitionStatus.REJECTED;
    requisition.rejectReason = dto.reason;
    requisition.approvedBy = user.id;
    requisition.approvedAt = new Date();
    await this.requisitionRepository.save(requisition);

    return this.findOne(id, user);
  }

  async cancel(id: number, user: AuthUser) {
    const requisition = await this.requisitionRepository.findOne({
      where: { id },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }

    if (
      user.role === Role.STORE_MANAGER &&
      (!user.locationId || requisition.storeId !== user.locationId)
    ) {
      throw new ForbiddenException(
        'Bạn chỉ được huỷ đề nghị của cửa hàng mình',
      );
    }
    if (requisition.status !== RequisitionStatus.PENDING) {
      throw new BadRequestException('Chỉ huỷ được đề nghị đang chờ duyệt');
    }

    requisition.status = RequisitionStatus.CANCELLED;
    await this.requisitionRepository.save(requisition);

    return this.findOne(id, user);
  }

  private async prepareItems(dto: CreateRequisitionDto) {
    const prepared: {
      productId: number;
      unitId: number;
      quantity: number;
      baseQuantity: number;
    }[] = [];

    for (const item of dto.items) {
      const product = await this.productRepository.findOne({
        where: { id: item.productId, isActive: true },
      });
      if (!product) {
        throw new BadRequestException(
          `Sản phẩm #${item.productId} không tồn tại hoặc đã ngừng kinh doanh`,
        );
      }

      const productUnit = await this.productUnitRepository.findOne({
        where: { productId: item.productId, unitId: item.unitId },
      });
      if (!productUnit) {
        throw new BadRequestException(
          `Đơn vị #${item.unitId} không thuộc sản phẩm #${item.productId}`,
        );
      }

      prepared.push({
        productId: item.productId,
        unitId: item.unitId,
        quantity: item.quantity,
        baseQuantity: toBaseQuantity(item.quantity, productUnit.factor),
      });
    }

    return prepared;
  }

  private assertCanView(requisition: Requisition, user: AuthUser) {
    if (
      user.role === Role.STORE_MANAGER &&
      (!user.locationId || requisition.storeId !== user.locationId)
    ) {
      throw new ForbiddenException(
        'Bạn chỉ được xem đề nghị của cửa hàng mình',
      );
    }
  }

  private async generateCode(manager: EntityManager) {
    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0',
    )}${String(now.getDate()).padStart(2, '0')}`;
    const prefix = `DN${datePart}`;

    const count = await manager.count(Requisition, {
      where: { code: Like(`${prefix}%`) },
    });

    return `${prefix}${String(count + 1).padStart(3, '0')}`;
  }
}
