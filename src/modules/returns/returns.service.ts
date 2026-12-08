/**
 * Nghiệp vụ trả hàng: tạo phiếu chưa đổi tồn kho, duyệt thì trừ tồn cửa hàng, kho
 * xác nhận đã nhận thì cộng tồn kho theo số thực nhận; sinh mã PT + ngày.
 * Multi-warehouse: mỗi phiếu trả truy vết phiếu xuất gốc — kho nhận hàng trả là
 * kho của phiếu xuất đó (delivery.warehouseId), không phải "kho đầu tiên".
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
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { createIdempotently } from '../../common/idempotency/idempotency.service';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { LocationType } from '../../common/enums/location-type.enum';
import { ReturnStatus } from '../../common/enums/return-status.enum';
import { Role } from '../../common/enums/role.enum';
import { generateDocumentCode } from '../../common/utils/document-code';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import {
  assertWarehouseAccess,
  buildWarehouseScope,
} from '../../common/warehouse/warehouse-scope';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { StockReturnItem } from '../../entities/stock-return-item.entity';
import { StockReturn } from '../../entities/stock-return.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { EventsService } from '../events/events.service';
import { ConfirmReturnDto } from './dto/confirm-return.dto';
import { CreateReturnDto } from './dto/create-return.dto';
import { QueryReturnsDto } from './dto/query-returns.dto';
import { RejectReturnDto } from './dto/reject-return.dto';

@Injectable()
export class ReturnsService {
  constructor(
    @InjectRepository(StockReturn)
    private readonly returnRepository: Repository<StockReturn>,
    @InjectRepository(StockReturnItem)
    private readonly itemRepository: Repository<StockReturnItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    @InjectRepository(Delivery)
    private readonly deliveryRepository: Repository<Delivery>,
    private readonly inventoriesService: InventoriesService,
    private readonly dataSource: DataSource,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async findAll(query: QueryReturnsDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.returnRepository
      .createQueryBuilder('stockReturn')
      .leftJoinAndSelect('stockReturn.store', 'store')
      .leftJoinAndSelect('stockReturn.warehouse', 'warehouse')
      .leftJoinAndSelect('stockReturn.delivery', 'delivery')
      .leftJoinAndSelect('stockReturn.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .leftJoinAndSelect('item.unit', 'unit')
      .orderBy('stockReturn.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (user.role === Role.STORE_MANAGER) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      qb.andWhere('stockReturn.storeId = :storeId', {
        storeId: user.locationId,
      });
    } else {
      if (query.storeId) {
        qb.andWhere('stockReturn.storeId = :storeId', {
          storeId: query.storeId,
        });
      }
      // Multi-warehouse: QL kho bị ép về kho mình quản lý (bỏ qua warehouseId
      // khác từ client); ADMIN/role khác lọc theo query.warehouseId nếu có.
      const scopeWarehouseId =
        user.role === Role.WAREHOUSE_MANAGER
          ? buildWarehouseScope(user)
          : query.warehouseId;
      if (scopeWarehouseId) {
        qb.andWhere('stockReturn.warehouseId = :warehouseId', {
          warehouseId: scopeWarehouseId,
        });
      }
    }

    if (query.status) {
      qb.andWhere('stockReturn.status = :status', { status: query.status });
    }
    if (query.reason) {
      qb.andWhere('stockReturn.reason = :reason', { reason: query.reason });
    }
    if (query.from) {
      qb.andWhere('stockReturn.createdAt >= :from', {
        from: new Date(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('stockReturn.createdAt <= :to', {
        to: new Date(query.to),
      });
    }
    if (query.search) {
      qb.andWhere(
        '(stockReturn.code LIKE :search OR stockReturn.note LIKE :search)',
        { search: `%${query.search}%` },
      );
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
    const stockReturn = await this.returnRepository.findOne({
      where: { id },
      relations: {
        store: true,
        warehouse: true,
        delivery: true,
        items: {
          product: { baseUnit: true, category: true },
          unit: true,
        },
      },
    });
    if (!stockReturn) {
      throw new NotFoundException('Không tìm thấy phiếu trả hàng');
    }

    this.assertCanView(stockReturn, user);
    return stockReturn;
  }

  /**
   * Tạo phiếu trả hàng thuộc cửa hàng đang đăng nhập, truy vết theo phiếu xuất gốc.
   * Tạo phiếu ở trạng thái PENDING chỉ ghi nhận yêu cầu; tồn kho cửa hàng và kho
   * nhận hàng trả chỉ thay đổi sau khi kho duyệt và xác nhận đã nhận hàng thực tế.
   */
  async create(dto: CreateReturnDto, user: AuthUser, idempotencyKey?: string) {
    if (!user.locationId) {
      throw new BadRequestException('Tài khoản chưa được gán cửa hàng');
    }

    const store = await this.locationRepository.findOne({
      where: { id: user.locationId },
    });
    if (!store || store.type !== LocationType.STORE) {
      throw new BadRequestException('Cửa hàng không hợp lệ');
    }

    // Multi-warehouse: phiếu trả phải gắn với phiếu xuất gốc; kho nhận hàng trả
    // là kho của phiếu xuất đó (không còn "kho đầu tiên đang hoạt động").
    const delivery = await this.deliveryRepository.findOne({
      where: { id: dto.deliveryId },
      relations: { warehouse: true },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất gốc');
    }
    if (delivery.storeId !== user.locationId) {
      throw new ForbiddenException(
        'Chỉ được trả hàng theo phiếu xuất của cửa hàng mình',
      );
    }
    if (
      delivery.status !== DeliveryStatus.RECEIVED &&
      delivery.status !== DeliveryStatus.PARTIALLY_RECEIVED
    ) {
      throw new BadRequestException(
        'Chỉ trả được hàng theo phiếu xuất đã nhận (đủ hoặc thiếu)',
      );
    }
    const warehouse = delivery.warehouse;
    if (
      !warehouse ||
      warehouse.type !== LocationType.WAREHOUSE ||
      !warehouse.isActive
    ) {
      throw new BadRequestException(
        'Kho của phiếu xuất gốc không còn hoạt động',
      );
    }

    const preparedItems = await this.prepareItems(dto);
    let createdNow = false;

    const id = await createIdempotently(
      this.dataSource,
      { scope: 'returns:create', actorId: user.id, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const code = await generateDocumentCode(manager, StockReturn, 'PT');
      const entity = manager.create(StockReturn, {
        code,
        storeId: store.id,
        warehouseId: warehouse.id,
        deliveryId: delivery.id,
        status: ReturnStatus.PENDING,
        reason: dto.reason,
        note: dto.note,
        createdBy: user.id,
        items: preparedItems.map((item) =>
          manager.create(StockReturnItem, item),
        ),
      });
      return manager.save(entity);
      },
    );

    const stockReturn = await this.findOne(id, user);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'returns',
        action: 'created',
        id: stockReturn.id,
        code: stockReturn.code,
        storeId: stockReturn.storeId,
        storeName: stockReturn.store?.name ?? null,
        warehouseId: stockReturn.warehouseId,
        actorId: user.id,
      });
    }
    return stockReturn;
  }

  /** Duyệt phiếu trả và trừ tồn cửa hàng trong transaction. */
  async approve(id: number, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const stockReturn = await this.lockReturn(manager, id);
      if (stockReturn.status !== ReturnStatus.PENDING) {
        throw new BadRequestException('Chỉ duyệt được phiếu đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ duyệt được phiếu trả về kho mình.
      assertWarehouseAccess(user, stockReturn.warehouseId);
      const items = await this.findReturnItems(manager, id);
      for (const item of items) {
        await this.inventoriesService.adjustStock(manager, {
          locationId: stockReturn.storeId,
          productId: item.productId,
          quantityChange: -item.baseQuantity,
          type: InventoryTransactionType.RETURN_OUT,
          refType: 'RETURN',
          refId: stockReturn.id,
          note: `Trả hàng theo phiếu ${stockReturn.code}`,
          createdBy: user.id,
        });
      }

      await manager.update(StockReturn, stockReturn.id, {
        status: ReturnStatus.APPROVED,
        approvedBy: user.id,
        approvedAt: new Date(),
      });
    });

    const stockReturn = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'returns',
      action: 'approved',
      id: stockReturn.id,
      code: stockReturn.code,
      storeId: stockReturn.storeId,
      storeName: stockReturn.store?.name ?? null,
      warehouseId: stockReturn.warehouseId,
      actorId: user.id,
    });
    return stockReturn;
  }

  async reject(id: number, dto: RejectReturnDto, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const stockReturn = await this.lockReturn(manager, id);
      if (stockReturn.status !== ReturnStatus.PENDING) {
        throw new BadRequestException('Chỉ từ chối được phiếu đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ từ chối phiếu trả về kho mình.
      assertWarehouseAccess(user, stockReturn.warehouseId);
      await manager.update(StockReturn, id, {
        status: ReturnStatus.REJECTED,
        rejectReason: dto.reason,
        approvedBy: user.id,
        approvedAt: new Date(),
      });
    });

    const stockReturn = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'returns',
      action: 'rejected',
      id: stockReturn.id,
      code: stockReturn.code,
      storeId: stockReturn.storeId,
      storeName: stockReturn.store?.name ?? null,
      warehouseId: stockReturn.warehouseId,
      actorId: user.id,
    });
    return stockReturn;
  }

  async confirm(id: number, dto: ConfirmReturnDto, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const stockReturn = await this.lockReturn(manager, id);
      if (stockReturn.status !== ReturnStatus.APPROVED) {
        throw new BadRequestException(
          'Chỉ xác nhận nhận hàng cho phiếu đã được duyệt',
        );
      }
      // Multi-warehouse: chỉ kho của phiếu được xác nhận nhận hàng trả.
      assertWarehouseAccess(user, stockReturn.warehouseId);

      const items = await this.findReturnItems(manager, id);
      const confirmations = new Map((dto.items ?? []).map((item) => [item.itemId, item]));
      if (confirmations.size !== items.length || dto.items?.length !== items.length) {
        throw new BadRequestException(
          'Vui lòng gửi số lượng thực nhận cho tất cả dòng hàng',
        );
      }

      for (const item of items) {
        const confirmation = confirmations.get(item.id);
        const received = confirmation?.receivedQuantity;

        if (received == null || !Number.isFinite(received) || received < 0 || received > item.quantity) {
          throw new BadRequestException(
            `Số lượng thực nhận của sản phẩm #${item.productId} phải từ 0 đến ${item.quantity}`,
          );
        }

        const receivedBaseQuantity = item.baseQuantity > 0
          ? toBaseQuantity(received, item.baseQuantity / item.quantity)
          : 0;

        item.receivedQuantity = received;
        item.receivedBaseQuantity = receivedBaseQuantity;
        if (confirmation?.note !== undefined) {
          item.note = confirmation.note;
        }

        if (receivedBaseQuantity === 0) continue;
        await this.inventoriesService.adjustStock(manager, {
          locationId: stockReturn.warehouseId,
          productId: item.productId,
          quantityChange: receivedBaseQuantity,
          type: InventoryTransactionType.RETURN_IN,
          refType: 'RETURN',
          refId: stockReturn.id,
          note: `Kho nhận hàng trả theo phiếu ${stockReturn.code}`,
          createdBy: user.id,
        });
      }

      await manager.save(StockReturnItem, items);
      await manager.update(StockReturn, stockReturn.id, {
        status: ReturnStatus.RECEIVED,
        receivedBy: user.id,
        receivedAt: new Date(),
        note: dto.note ?? stockReturn.note,
      });
    });

    const stockReturn = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'returns',
      action: 'confirmed',
      id: stockReturn.id,
      code: stockReturn.code,
      storeId: stockReturn.storeId,
      storeName: stockReturn.store?.name ?? null,
      warehouseId: stockReturn.warehouseId,
      actorId: user.id,
    });
    return stockReturn;
  }

  async cancel(id: number, user: AuthUser) {
    await this.dataSource.transaction(async (manager) => {
      const stockReturn = await this.lockReturn(manager, id);

      if (
        user.role === Role.STORE_MANAGER &&
        (!user.locationId || stockReturn.storeId !== user.locationId)
      ) {
        throw new ForbiddenException(
          'Bạn chỉ được huỷ phiếu trả của cửa hàng mình',
        );
      }
      if (stockReturn.status !== ReturnStatus.PENDING) {
        throw new BadRequestException('Chỉ huỷ được phiếu đang chờ duyệt');
      }

      const result = await manager.update(
        StockReturn,
        { id, status: ReturnStatus.PENDING },
        { status: ReturnStatus.CANCELLED },
      );
      if (result.affected !== 1) {
        throw new BadRequestException('Phiếu trả đã được xử lý bởi yêu cầu khác');
      }
    });

    const stockReturn = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'returns',
      action: 'cancelled',
      id: stockReturn.id,
      code: stockReturn.code,
      storeId: stockReturn.storeId,
      storeName: stockReturn.store?.name ?? null,
      warehouseId: stockReturn.warehouseId,
      actorId: user.id,
    });
    return stockReturn;
  }

  private async lockReturn(manager: EntityManager, id: number) {
    const stockReturn = await manager.findOne(StockReturn, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!stockReturn) {
      throw new NotFoundException('Không tìm thấy phiếu trả hàng');
    }
    return stockReturn;
  }

  private findReturnItems(manager: EntityManager, returnId: number) {
    return manager.find(StockReturnItem, {
      where: { returnId },
      order: { productId: 'ASC', id: 'ASC' },
    });
  }

  private async prepareItems(dto: CreateReturnDto) {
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

  private assertCanView(stockReturn: StockReturn, user: AuthUser) {
    if (
      user.role === Role.STORE_MANAGER &&
      (!user.locationId || stockReturn.storeId !== user.locationId)
    ) {
      throw new ForbiddenException(
        'Bạn chỉ được xem phiếu trả của cửa hàng mình',
      );
    }
    // Multi-warehouse: QL kho chỉ xem được phiếu trả về kho mình quản lý.
    assertWarehouseAccess(user, stockReturn.warehouseId);
  }

}
