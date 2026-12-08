/**
 * Nghiệp vụ xuất kho: mỗi đề nghị chỉ có một phiếu xuất chính; tạo phiếu chưa trừ
 * tồn, duyệt mới trừ tồn kho trung tâm, cửa hàng xác nhận thì cộng tồn cửa hàng
 * theo số thực nhận và phần thiếu được xuất bổ sung qua `parentDeliveryId`.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  OnModuleInit,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Not, Repository } from 'typeorm';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { createIdempotently } from '../../common/idempotency/idempotency.service';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { Role } from '../../common/enums/role.enum';
import { generateDocumentCode } from '../../common/utils/document-code';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import {
  assertWarehouseAccess,
  buildWarehouseScope,
  resolveWarehouseForWrite,
} from '../../common/warehouse/warehouse-scope';
import { AuthUser } from '../../decorators/current-user.decorator';
import { DeliveryItem } from '../../entities/delivery-item.entity';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Requisition } from '../../entities/requisition.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { InventoryTransaction } from '../../entities/inventory-transaction.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { EventsService } from '../events/events.service';
import { ConfirmDeliveryDto } from './dto/confirm-delivery.dto';
import { CreateDeliveryDto } from './dto/create-delivery.dto';
import { QueryDeliveriesDto } from './dto/query-deliveries.dto';
import { SupplementDeliveryDto } from './dto/supplement-delivery.dto';

@Injectable()
export class DeliveriesService implements OnModuleInit {
  constructor(
    @InjectRepository(Delivery)
    private readonly deliveryRepository: Repository<Delivery>,
    @InjectRepository(DeliveryItem)
    private readonly itemRepository: Repository<DeliveryItem>,
    @InjectRepository(Requisition)
    private readonly requisitionRepository: Repository<Requisition>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    private readonly inventoriesService: InventoriesService,
    private readonly dataSource: DataSource,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async onModuleInit() {
    const legacyDeliveries = await this.deliveryRepository.find({
      where: { status: DeliveryStatus.RECEIVED },
      relations: { items: true },
    });
    for (const delivery of legacyDeliveries) {
      if (this.hasShortReceipt(delivery.items ?? [])) {
        await this.deliveryRepository.update(delivery.id, {
          status: DeliveryStatus.PARTIALLY_RECEIVED,
        });
      }
    }

    const legacyRequisitions = await this.requisitionRepository.find({
      where: [
        { status: RequisitionStatus.FULFILLED },
        { status: RequisitionStatus.DELIVERY_CREATED },
      ],
      select: { id: true },
    });

    for (const { id } of legacyRequisitions) {
      await this.dataSource.transaction('READ COMMITTED', async (manager) => {
        const requisition = await this.lockRequisition(manager, id);
        const deliveries = await manager.find(Delivery, {
          where: { requisitionId: id, parentDeliveryId: Not(IsNull()) },
          relations: { items: true },
        });
        const primary = await manager.findOne(Delivery, {
          where: { requisitionId: id, parentDeliveryId: IsNull() },
        });

        let status = RequisitionStatus.APPROVED;
        if (primary?.status === DeliveryStatus.PENDING) {
          status = RequisitionStatus.DELIVERY_CREATED;
        } else if (primary?.status === DeliveryStatus.APPROVED) {
          status = RequisitionStatus.IN_TRANSIT;
        } else if (this.isConfirmedStatus(primary?.status)) {
          const items = await manager.findBy(RequisitionItem, { requisitionId: id });
          const allDeliveries = [
            primary,
            ...deliveries,
          ];
          const primaryItems = await manager.find(DeliveryItem, {
            where: { deliveryId: primary.id },
          });
          primary.items = primaryItems;
          const shortages = this.getShortages(items, allDeliveries);
          status = shortages.length === 0
            ? RequisitionStatus.FULFILLED
            : allDeliveries.some((delivery) => this.isOpenSupplement(delivery))
              ? RequisitionStatus.SUPPLEMENT_PENDING
              : RequisitionStatus.PARTIALLY_FULFILLED;
        }

        if (requisition.status !== status) {
          await manager.update(Requisition, id, { status });
        }
      });
    }
  }

  async findAll(query: QueryDeliveriesDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.deliveryRepository
      .createQueryBuilder('delivery')
      .leftJoinAndSelect('delivery.store', 'store')
      .leftJoinAndSelect('delivery.warehouse', 'warehouse')
      .leftJoinAndSelect('delivery.requisition', 'requisition')
      .leftJoinAndSelect('delivery.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .leftJoinAndSelect('item.unit', 'unit')
      .orderBy('delivery.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (user.role === Role.STORE_MANAGER) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      qb.andWhere('delivery.storeId = :storeId', { storeId: user.locationId });
    } else if (query.storeId) {
      qb.andWhere('delivery.storeId = :storeId', { storeId: query.storeId });
    }

    // Multi-warehouse: QL kho bị ép về kho mình quản lý (bỏ qua warehouseId
    // khác từ client); ADMIN/role khác lọc theo query.warehouseId nếu có.
    const scopeWarehouseId =
      user.role === Role.WAREHOUSE_MANAGER
        ? buildWarehouseScope(user)
        : query.warehouseId;
    if (scopeWarehouseId) {
      qb.andWhere('delivery.warehouseId = :warehouseId', {
        warehouseId: scopeWarehouseId,
      });
    }
    if (query.requisitionId) {
      qb.andWhere('delivery.requisitionId = :requisitionId', {
        requisitionId: query.requisitionId,
      });
    }
    if (query.status) {
      qb.andWhere('delivery.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('delivery.createdAt >= :from', {
        from: new Date(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('delivery.createdAt <= :to', { to: new Date(query.to) });
    }
    if (query.search) {
      qb.andWhere('(delivery.code LIKE :search OR delivery.note LIKE :search)', {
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
    const delivery = await this.deliveryRepository.findOne({
      where: { id },
      relations: {
        store: true,
        warehouse: true,
        requisition: { items: true },
        parentDelivery: true,
        items: {
          product: { baseUnit: true, category: true },
          unit: true,
        },
      },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }

    this.assertCanView(delivery, user);
    if (!this.isConfirmedStatus(delivery.status) || delivery.parentDeliveryId) {
      return { ...delivery, canCreateSupplement: false, openSupplement: null };
    }

    const deliveries = await this.deliveryRepository.find({
      where: { requisitionId: delivery.requisitionId },
      relations: { items: true },
      order: { id: 'ASC' },
    });
    const open = deliveries.find((candidate) => this.isOpenSupplement(candidate));
    const shortages = this.getShortages(delivery.requisition.items, deliveries);
    return {
      ...delivery,
      canCreateSupplement: !open && shortages.length > 0,
      openSupplement: open ? { id: open.id, code: open.code } : null,
    };
  }

  /**
   * Tạo thủ công phiếu xuất chính từ đề nghị đã được duyệt.
   * Không tự động tạo phiếu khi bước duyệt đề nghị xảy ra và không trừ tồn kho
   * tại bước này; tồn kho trung tâm chỉ giảm khi phiếu xuất được duyệt ở bước sau.
   * Hàm kiểm tra đề nghị chưa có phiếu xuất chính để tránh tạo hai phiếu trùng nhau,
   * đồng thời giữ riêng phiếu xuất bổ sung bằng parentDeliveryId.
   */
  async create(dto: CreateDeliveryDto, user: AuthUser, idempotencyKey?: string) {
    let createdNow = false;
    const id = await createIdempotently(
      this.dataSource,
      { scope: 'deliveries:create', actorId: user.id, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const requisition = await this.lockRequisition(manager, dto.requisitionId);
      if (requisition.status !== RequisitionStatus.APPROVED) {
        throw new BadRequestException(
          'Chỉ tạo phiếu xuất từ đề nghị đã được duyệt',
        );
      }
      const existingDelivery = await manager.findOneBy(Delivery, {
        requisitionId: requisition.id,
        parentDeliveryId: IsNull(),
        status: Not(DeliveryStatus.CANCELLED),
      });
      if (existingDelivery) {
        throw new BadRequestException('Đề nghị này đã có phiếu xuất kho');
      }

      // Multi-warehouse: kho xuất được suy theo phân quyền (không còn "kho đầu
      // tiên"), nhưng nguồn authority là kho phục vụ gắn trên đề nghị — kế thừa
      // từ store lúc tạo đề nghị, không cho chỉ định khác.
      const warehouse = await resolveWarehouseForWrite(
        manager,
        user,
        undefined,
        requisition.storeId,
      );
      // Multi-warehouse: kho ghi vào phiếu là kho đã có trên đề nghị (fallback
      // cho bản ghi legacy null). Phải chặn QL kho của kho khác Ở ĐÂY — bên
      // trong transaction — vì findOne() ở cuối hàm chỉ chạy sau khi commit.
      const deliveryWarehouseId = requisition.warehouseId ?? warehouse.id;
      assertWarehouseAccess(user, deliveryWarehouseId);

      const items = await manager.findBy(RequisitionItem, { requisitionId: requisition.id });
      const preparedItems = items
        .filter((item) => (item.approvedQuantity ?? item.quantity) > 0)
        .map((item) =>
          manager.create(DeliveryItem, {
            productId: item.productId,
            unitId: item.unitId,
            quantity: item.approvedQuantity ?? item.quantity,
            baseQuantity: item.approvedBaseQuantity ?? item.baseQuantity,
          }),
        );
      if (preparedItems.length === 0) {
        throw new BadRequestException(
          'Đề nghị không có sản phẩm nào được duyệt với số lượng lớn hơn 0',
        );
      }

      const code = await generateDocumentCode(manager, Delivery, 'PX');
      const entity = manager.create(Delivery, {
        code,
        requisitionId: requisition.id,
        // Ưu tiên kho trên đề nghị; deliveryWarehouseId đã được kiểm tra quyền
        // và tính active của kho suy ra theo role.
        warehouseId: deliveryWarehouseId,
        storeId: requisition.storeId,
        status: DeliveryStatus.PENDING,
        note: dto.note,
        createdBy: user.id,
        items: preparedItems,
      });
      const savedDelivery = await manager.save(entity);

      // Chỉ chuyển trạng thái sau khi phiếu xuất được tạo thành công.
      // Việc duyệt phiếu xuất và trừ tồn kho vẫn là bước riêng.
      await manager.update(Requisition, requisition.id, {
        status: RequisitionStatus.DELIVERY_CREATED,
      });

      return savedDelivery;
      },
    );

    const delivery = await this.findOne(id, user);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'deliveries',
        action: 'created',
        id: delivery.id,
        code: delivery.code,
        storeId: delivery.storeId,
        storeName: delivery.store?.name ?? null,
        actorId: user.id,
      });
    }
    return delivery;
  }

  async approve(id: number, user: AuthUser) {
    await this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const { delivery, requisition } = await this.lockDelivery(manager, id);
      if (delivery.status !== DeliveryStatus.PENDING) {
        throw new BadRequestException('Chỉ duyệt được phiếu đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ duyệt được phiếu xuất của kho mình.
      assertWarehouseAccess(user, delivery.warehouseId);

      const items = await this.findDeliveryItems(manager, id);
      for (const item of items) {
        await this.inventoriesService.adjustStock(manager, {
          locationId: delivery.warehouseId,
          productId: item.productId,
          quantityChange: -item.baseQuantity,
          type: InventoryTransactionType.DELIVERY_OUT,
          refType: 'DELIVERY',
          refId: delivery.id,
          note: `Xuất kho theo phiếu ${delivery.code}`,
          createdBy: user.id,
        });
      }

      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.APPROVED,
        approvedBy: user.id,
        approvedAt: new Date(),
      });

      await manager.update(Requisition, requisition.id, {
        status: delivery.parentDeliveryId
          ? RequisitionStatus.SUPPLEMENT_PENDING
          : RequisitionStatus.IN_TRANSIT,
      });
    });

    const delivery = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'deliveries',
      action: 'approved',
      id: delivery.id,
      code: delivery.code,
      storeId: delivery.storeId,
      storeName: delivery.store?.name ?? null,
      actorId: user.id,
    });
    return delivery;
  }

  /**
   * Ghi nhận số lượng thực tế cửa hàng đã nhận từ phiếu xuất.
   * Chỉ cửa hàng được gán mới xác nhận được phiếu của cửa hàng đó; số thực nhận
   * nhỏ hơn số xuất được lưu để kho tạo phiếu xuất bổ sung cho phần thiếu/hỏng.
   */
  async confirm(id: number, dto: ConfirmDeliveryDto, user: AuthUser) {
    await this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const { delivery, requisition } = await this.lockDelivery(manager, id);
      if (delivery.status !== DeliveryStatus.APPROVED) {
        throw new BadRequestException(
          'Chỉ xác nhận nhận hàng cho phiếu đã được duyệt',
        );
      }

      if (user.role === Role.STORE_MANAGER) {
        if (!user.locationId || delivery.storeId !== user.locationId) {
          throw new ForbiddenException(
            'Bạn chỉ được xác nhận hàng của cửa hàng mình',
          );
        }
      } else if (user.role !== Role.ADMIN) {
        throw new ForbiddenException(
          'Chỉ quản lý cửa hàng được xác nhận nhận hàng',
        );
      }
      // Multi-warehouse: chặn ngang kho phòng trường hợp phân quyền thay đổi.
      assertWarehouseAccess(user, delivery.warehouseId);

      const confirmations = new Map(
        (dto.items ?? []).map((item) => [item.itemId, item]),
      );
      const items = await this.findDeliveryItems(manager, id);
      for (const item of items) {
        const confirmation = confirmations.get(item.id);
        const received = confirmation?.receivedQuantity ?? item.quantity;

        if (!Number.isFinite(received) || received < 0 || received > item.quantity) {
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

        await this.inventoriesService.adjustStock(manager, {
          locationId: delivery.storeId,
          productId: item.productId,
          quantityChange: receivedBaseQuantity,
          type: InventoryTransactionType.DELIVERY_IN,
          refType: 'DELIVERY',
          refId: delivery.id,
          note: `Nhận hàng theo phiếu ${delivery.code}`,
          createdBy: user.id,
        });
      }

      await manager.save(DeliveryItem, items);
      const status = this.hasShortReceipt(items)
        ? DeliveryStatus.PARTIALLY_RECEIVED
        : DeliveryStatus.RECEIVED;
      await manager.update(Delivery, delivery.id, {
        status,
        receivedBy: user.id,
        receivedAt: new Date(),
        note: dto.note ?? delivery.note,
      });

      await this.updateReceiptStatus(manager, requisition.id);
    });

    const delivery = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'deliveries',
      action: 'confirmed',
      id: delivery.id,
      code: delivery.code,
      storeId: delivery.storeId,
      storeName: delivery.store?.name ?? null,
      actorId: user.id,
    });
    return delivery;
  }

  async supplement(
    id: number,
    dto: SupplementDeliveryDto,
    user: AuthUser,
    idempotencyKey?: string,
  ) {
    let createdNow = false;
    const supplementId = await createIdempotently(
      this.dataSource,
      { scope: `deliveries:${id}:supplement`, actorId: user.id, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const { delivery, requisition } = await this.lockDelivery(manager, id);
      if (!this.isConfirmedStatus(delivery.status) || delivery.parentDeliveryId) {
        throw new BadRequestException(
          'Chỉ tạo phiếu bổ sung từ phiếu xuất chính đã được cửa hàng xác nhận',
        );
      }
      // Multi-warehouse: chỉ QL kho của phiếu (hoặc ADMIN) được tạo bổ sung.
      assertWarehouseAccess(user, delivery.warehouseId);
      const deliveries = await manager.find(Delivery, {
        where: { requisitionId: requisition.id },
        relations: { items: true },
      });
      if (deliveries.some((candidate) => this.isOpenSupplement(candidate))) {
        throw new BadRequestException('Đã có phiếu bổ sung đang được xử lý');
      }
      const approvedItems = await manager.findBy(RequisitionItem, { requisitionId: requisition.id });
      const shortages = this.getShortages(approvedItems, deliveries);
      if (shortages.length === 0) {
        throw new BadRequestException(
          'Phiếu này không còn hàng thiếu để xuất bổ sung',
        );
      }
      const code = await generateDocumentCode(manager, Delivery, 'PX');
      const entity = manager.create(Delivery, {
        code,
        requisitionId: requisition.id,
        warehouseId: delivery.warehouseId,
        storeId: delivery.storeId,
        parentDeliveryId: delivery.id,
        status: DeliveryStatus.PENDING,
        note: dto.note ?? `Xuất bổ sung cho phiếu ${delivery.code}`,
        createdBy: user.id,
        items: shortages.map((item) =>
          manager.create(DeliveryItem, item),
        ),
      });
      const saved = await manager.save(entity);
      await manager.update(Requisition, requisition.id, {
        status: RequisitionStatus.SUPPLEMENT_PENDING,
      });
      return saved;
      },
    );

    const supplement = await this.findOne(supplementId, user);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'deliveries',
        action: 'supplemented',
        id: supplement.id,
        code: supplement.code,
        storeId: supplement.storeId,
        storeName: supplement.store?.name ?? null,
        actorId: user.id,
      });
    }
    return supplement;
  }

  async cancel(id: number, user: AuthUser) {
    await this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const { delivery, requisition } = await this.lockDelivery(manager, id);
      if (delivery.status !== DeliveryStatus.PENDING) {
        throw new BadRequestException('Chỉ huỷ được phiếu đang chờ duyệt');
      }
      // Multi-warehouse: QL kho chỉ huỷ được phiếu xuất của kho mình — kiểm
      // tra trong transaction để không có thay đổi nào rơi ngoài lỗi 403.
      assertWarehouseAccess(user, delivery.warehouseId);

      const hasStockTransaction = await manager.existsBy(InventoryTransaction, {
        refType: 'DELIVERY',
        refId: delivery.id,
      });
      if (hasStockTransaction) {
        throw new BadRequestException('Phiếu xuất đã phát sinh giao dịch tồn kho');
      }
      await manager.update(Delivery, delivery.id, { status: DeliveryStatus.CANCELLED });
      if (delivery.parentDeliveryId) {
        await this.updateReceiptStatus(manager, requisition.id);
      } else if (requisition.status === RequisitionStatus.DELIVERY_CREATED) {
        await manager.update(Requisition, requisition.id, {
          status: RequisitionStatus.APPROVED,
        });
      }
    });

    const delivery = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'deliveries',
      action: 'cancelled',
      id: delivery.id,
      code: delivery.code,
      storeId: delivery.storeId,
      storeName: delivery.store?.name ?? null,
      actorId: user.id,
    });
    return delivery;
  }

  private assertCanView(delivery: Delivery, user: AuthUser) {
    if (
      user.role === Role.STORE_MANAGER &&
      (!user.locationId || delivery.storeId !== user.locationId)
    ) {
      throw new ForbiddenException(
        'Bạn chỉ được xem phiếu xuất của cửa hàng mình',
      );
    }
    // Multi-warehouse: QL kho chỉ xem được phiếu xuất của kho mình quản lý.
    assertWarehouseAccess(user, delivery.warehouseId);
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

  private async lockDelivery(manager: EntityManager, id: number) {
    const reference = await manager.findOneBy(Delivery, { id });
    if (!reference) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
    // Serialize all primary and supplemental mutations for the same requisition.
    const requisition = await this.lockRequisition(manager, reference.requisitionId);
    const delivery = await manager.findOne(Delivery, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
    return { delivery, requisition };
  }

  private findDeliveryItems(manager: EntityManager, deliveryId: number) {
    return manager.find(DeliveryItem, {
      where: { deliveryId },
      order: { productId: 'ASC', id: 'ASC' },
    });
  }

  private isOpenSupplement(delivery: Delivery) {
    return delivery.parentDeliveryId != null && (
      delivery.status === DeliveryStatus.PENDING ||
      delivery.status === DeliveryStatus.APPROVED
    );
  }

  private getShortages(
    items: RequisitionItem[],
    deliveries: Delivery[],
    includeOpen = true,
  ) {
    const quantities = new Map<string, {
      productId: number;
      unitId: number;
      approvedUnits: number;
      approvedBase: number;
      remainingBase: number;
    }>();
    for (const item of items) {
      const key = `${item.productId}:${item.unitId}`;
      const approvedUnits = Math.round((item.approvedQuantity ?? item.quantity) * 1000);
      const approvedBase = Math.round((item.approvedBaseQuantity ?? item.baseQuantity) * 1000);
      const total = quantities.get(key) ?? {
        productId: item.productId,
        unitId: item.unitId,
        approvedUnits: 0,
        approvedBase: 0,
        remainingBase: 0,
      };
      total.approvedUnits += approvedUnits;
      total.approvedBase += approvedBase;
      total.remainingBase += approvedBase;
      quantities.set(key, total);
    }
    for (const delivery of deliveries) {
      const received = this.isConfirmedStatus(delivery.status);
      if (!received && !(includeOpen && this.isOpenSupplement(delivery))) continue;
      for (const item of delivery.items) {
        const total = quantities.get(`${item.productId}:${item.unitId}`);
        if (!total) continue;
        const base = received
          ? item.receivedBaseQuantity ?? (
              item.receivedQuantity == null || item.quantity === 0
                ? 0
                : item.receivedQuantity * item.baseQuantity / item.quantity
            )
          : item.baseQuantity;
        total.remainingBase -= Math.round(base * 1000);
      }
    }
    return [...quantities.values()]
      .filter((item) => item.remainingBase > 0)
      .map((item) => ({
        productId: item.productId,
        unitId: item.unitId,
        baseQuantity: item.remainingBase / 1000,
        quantity: Math.max(1, Math.round(
          item.remainingBase * item.approvedUnits / item.approvedBase,
        )) / 1000,
      }));
  }

  private async updateReceiptStatus(manager: EntityManager, requisitionId: number) {
    const items = await manager.findBy(RequisitionItem, { requisitionId });
    const deliveries = await manager.find(Delivery, {
      where: { requisitionId },
      relations: { items: true },
    });
    let status = RequisitionStatus.FULFILLED;
    if (this.getShortages(items, deliveries, false).length > 0) {
      status = deliveries.some((delivery) => this.isOpenSupplement(delivery))
        ? RequisitionStatus.SUPPLEMENT_PENDING
        : RequisitionStatus.PARTIALLY_FULFILLED;
    }
    await manager.update(Requisition, requisitionId, { status });
  }

  private isConfirmedStatus(status?: DeliveryStatus) {
    return (
      status === DeliveryStatus.RECEIVED ||
      status === DeliveryStatus.PARTIALLY_RECEIVED
    );
  }

  private hasShortReceipt(items: DeliveryItem[]) {
    return items.some(
      (item) =>
        Math.round(Number(item.receivedQuantity ?? item.quantity) * 1000) <
        Math.round(Number(item.quantity) * 1000),
    );
  }
}
