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
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { LocationType } from '../../common/enums/location-type.enum';
import { createIdempotently } from '../../common/idempotency/idempotency.service';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { Role } from '../../common/enums/role.enum';
import { generateDocumentCode } from '../../common/utils/document-code';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import {
  assertWarehouseAccess,
  buildWarehouseScope,
} from '../../common/warehouse/warehouse-scope';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { Requisition } from '../../entities/requisition.entity';
import { WarehouseRulesService } from '../warehouse-rules/warehouse-rules.service';
import { ApproveRequisitionDto } from './dto/approve-requisition.dto';
import { CreateRequisitionDto } from './dto/create-requisition.dto';
import { QueryRequisitionsDto } from './dto/query-requisitions.dto';
import { RejectRequisitionDto } from './dto/reject-requisition.dto';
import { EventsService } from '../events/events.service';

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
    private readonly warehouseRulesService: WarehouseRulesService,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async findAll(query: QueryRequisitionsDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.requisitionRepository
      .createQueryBuilder('requisition')
      .leftJoinAndSelect('requisition.store', 'store')
      .leftJoinAndSelect('requisition.warehouse', 'warehouse')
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

    // Multi-warehouse: QL kho chỉ thấy đề nghị của kho mình; ADMIN lọc được
    // theo warehouseId. Role cửa hàng đã bị scope theo storeId ở trên nên
    // không cần rang thêm theo kho.
    if (user.role !== Role.STORE_MANAGER) {
      const scopeWarehouseId = buildWarehouseScope(user, query.warehouseId);
      if (scopeWarehouseId) {
        qb.andWhere('requisition.warehouseId = :scopeWarehouseId', {
          scopeWarehouseId,
        });
      }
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
        // Kèm kho phục vụ để frontend hiển thị/ đối chiếu kho mà không cần gọi thêm.
        warehouse: true,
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
   * Tạo đề nghị cấp hàng. Cửa hàng mặc định lấy từ locationId của tài khoản;
   * chỉ ADMIN được chỉ định cửa hàng khác và/hoặc override kho xuất. Kho được
   * snapshot vào đề nghị từ rule phục vụ đang hiệu lực (xem WarehouseRulesService).
   */
  async create(dto: CreateRequisitionDto, user: AuthUser, idempotencyKey?: string) {
    let storeId = user.locationId;
    if (user.role === Role.ADMIN) {
      if (!dto.storeId) {
        throw new BadRequestException('ADMIN phải chọn cửa hàng khi lập đề nghị');
      }
      storeId = dto.storeId;
    } else if (dto.storeId !== undefined && dto.storeId !== storeId) {
      throw new ForbiddenException(
        'Bạn chỉ được lập đề nghị cho cửa hàng của mình',
      );
    }
    if (!storeId) {
      throw new BadRequestException('Tài khoản chưa được gán cửa hàng');
    }

    const store = await this.locationRepository.findOne({
      where: { id: storeId },
    });
    if (!store || store.type !== LocationType.STORE) {
      throw new BadRequestException('Cửa hàng không hợp lệ');
    }
    const warehouse = await this.warehouseRulesService.resolveForRequisition(
      store.id,
      user,
      dto.warehouseId,
    );

    const preparedItems = await this.prepareItems(dto);
    let createdNow = false;

    const id = await createIdempotently(
      this.dataSource,
      { scope: 'requisitions:create', actorId: user.id, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const code = await generateDocumentCode(manager, Requisition, 'DN');
      const entity = manager.create(Requisition, {
        code,
        storeId: store.id,
        warehouseId: warehouse.id,
        note: dto.note,
        createdBy: user.id,
        status: RequisitionStatus.PENDING,
        items: preparedItems.map((item) =>
          manager.create(RequisitionItem, item),
        ),
      });
      return manager.save(entity);
      },
    );

    const requisition = await this.findOne(id, user);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'requisitions',
        action: 'created',
        id: requisition.id,
        code: requisition.code,
        storeId: requisition.storeId,
        storeName: requisition.store?.name ?? null,
        actorId: user.id,
      });
    }
    return requisition;
  }

  /**
   * Duyệt đề nghị một cấp cho ADMIN hoặc quản lý kho.
   * Số lượng duyệt có thể thấp hơn số lượng yêu cầu và chỉ dòng được duyệt dương
   * mới được dùng làm cơ sở tạo phiếu xuất; bước này không tự tạo phiếu xuất.
   */
  async approve(id: number, dto: ApproveRequisitionDto, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const requisition = await this.lockRequisition(manager, id);
      if (requisition.status !== RequisitionStatus.PENDING) {
        throw new BadRequestException('Chỉ duyệt được đề nghị đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ duyệt được đề nghị của kho mình quản lý.
      assertWarehouseAccess(user, requisition.warehouseId);

      const overrides = new Map(
        (dto.items ?? []).map((item) => [item.itemId, item.approvedQuantity]),
      );
      const items = await manager.findBy(RequisitionItem, { requisitionId: id });
      let totalApprovedQuantity = 0;
      for (const item of items) {
        const approved = overrides.get(item.id) ?? item.quantity;
        if (approved < 0 || approved > item.quantity) {
          throw new BadRequestException(
            `Số lượng duyệt của sản phẩm #${item.productId} phải từ 0 đến ${item.quantity}`,
          );
        }
        totalApprovedQuantity += approved;

        const productUnit = await manager.findOneBy(ProductUnit, {
          productId: item.productId,
          unitId: item.unitId,
        });
        if (!productUnit) {
          throw new BadRequestException(
            `Không tìm thấy cấu hình đơn vị của sản phẩm #${item.productId}`,
          );
        }
        item.approvedQuantity = approved;
        item.approvedBaseQuantity = toBaseQuantity(approved, productUnit.factor);
      }

      if (totalApprovedQuantity <= 0) {
        throw new BadRequestException(
          'Không thể duyệt đề nghị với tổng số lượng bằng 0. Vui lòng chọn “Từ chối đề nghị” nếu không cấp hàng.',
        );
      }

      await manager.save(RequisitionItem, items);
      await manager.update(Requisition, id, {
        status: RequisitionStatus.APPROVED,
        approvedBy: user.id,
        approvedAt: new Date(),
        rejectReason: null,
      });
    });

    const requisition = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'requisitions',
      action: 'approved',
      id: requisition.id,
      code: requisition.code,
      storeId: requisition.storeId,
      storeName: requisition.store?.name ?? null,
      actorId: user.id,
    });
    return requisition;
  }

  async reject(id: number, dto: RejectRequisitionDto, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const requisition = await this.lockRequisition(manager, id);
      if (requisition.status !== RequisitionStatus.PENDING) {
        throw new BadRequestException('Chỉ từ chối được đề nghị đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ từ chối được đề nghị của kho mình quản lý.
      assertWarehouseAccess(user, requisition.warehouseId);
      await manager.update(Requisition, id, {
        status: RequisitionStatus.REJECTED,
        rejectReason: dto.reason,
        approvedBy: user.id,
        approvedAt: new Date(),
      });
    });

    const requisition = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'requisitions',
      action: 'rejected',
      id: requisition.id,
      code: requisition.code,
      storeId: requisition.storeId,
      storeName: requisition.store?.name ?? null,
      actorId: user.id,
    });
    return requisition;
  }

  async cancel(id: number, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const requisition = await this.lockRequisition(manager, id);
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
      await manager.update(Requisition, id, {
        status: RequisitionStatus.CANCELLED,
      });
    });

    const requisition = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'requisitions',
      action: 'cancelled',
      id: requisition.id,
      code: requisition.code,
      storeId: requisition.storeId,
      storeName: requisition.store?.name ?? null,
      actorId: user.id,
    });
    return requisition;
  }

  private async lockRequisition(manager: EntityManager, id: number) {
    const requisition = await manager.findOne(Requisition, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }
    return requisition;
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

}
