/**
 * Nghiệp vụ xuất kho: mỗi đề nghị chỉ có một phiếu xuất chính; tạo phiếu chưa trừ
 * tồn, duyệt mới trừ tồn kho trung tâm, cửa hàng xác nhận thì cộng tồn cửa hàng
 * theo số thực nhận và phần thiếu được xuất bổ sung qua `parentDeliveryId`.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Like, Repository } from 'typeorm';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { LocationType } from '../../common/enums/location-type.enum';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { Role } from '../../common/enums/role.enum';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import { AuthUser } from '../../decorators/current-user.decorator';
import { DeliveryItem } from '../../entities/delivery-item.entity';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Requisition } from '../../entities/requisition.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { ConfirmDeliveryDto } from './dto/confirm-delivery.dto';
import { CreateDeliveryDto } from './dto/create-delivery.dto';
import { QueryDeliveriesDto } from './dto/query-deliveries.dto';
import { SupplementDeliveryDto } from './dto/supplement-delivery.dto';

@Injectable()
export class DeliveriesService {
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
  ) {}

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

    if (query.warehouseId) {
      qb.andWhere('delivery.warehouseId = :warehouseId', {
        warehouseId: query.warehouseId,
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
        requisition: true,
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
    return delivery;
  }

  /**
   * Tạo thủ công phiếu xuất chính từ đề nghị đã được duyệt.
   * Không tự động tạo phiếu khi bước duyệt đề nghị xảy ra và không trừ tồn kho
   * tại bước này; tồn kho trung tâm chỉ giảm khi phiếu xuất được duyệt ở bước sau.
   * Hàm kiểm tra đề nghị chưa có phiếu xuất chính để tránh tạo hai phiếu trùng nhau,
   * đồng thời giữ riêng phiếu xuất bổ sung bằng parentDeliveryId.
   */
  async create(dto: CreateDeliveryDto, user: AuthUser) {
    const requisition = await this.requisitionRepository.findOne({
      where: { id: dto.requisitionId },
      relations: { items: true, store: true },
    });
    if (!requisition) {
      throw new NotFoundException('Không tìm thấy đề nghị cấp hàng');
    }
    if (requisition.status !== RequisitionStatus.APPROVED) {
      throw new BadRequestException(
        'Chỉ tạo phiếu xuất từ đề nghị đã được duyệt',
      );
    }

    // Một đề nghị chỉ có một phiếu xuất chính. Phiếu có parentDeliveryId
    // là phiếu bổ sung và không bị tính vào kiểm tra này.
    const existingDelivery = await this.deliveryRepository.findOne({
      where: {
        requisitionId: requisition.id,
        parentDeliveryId: IsNull(),
      },
    });
    if (existingDelivery) {
      throw new BadRequestException('Đề nghị này đã có phiếu xuất kho');
    }

    const warehouse = await this.locationRepository.findOne({
      where: { type: LocationType.WAREHOUSE, isActive: true },
      order: { id: 'ASC' },
    });
    if (!warehouse) {
      throw new BadRequestException('Chưa có kho trung tâm đang hoạt động');
    }

    const preparedItems: Partial<DeliveryItem>[] = [];
    for (const item of requisition.items) {
      const quantity = item.approvedQuantity ?? item.quantity;
      if (quantity <= 0) continue;

      preparedItems.push({
        productId: item.productId,
        unitId: item.unitId,
        quantity,
        baseQuantity: item.approvedBaseQuantity ?? item.baseQuantity,
      });
    }

    if (preparedItems.length === 0) {
      throw new BadRequestException(
        'Đề nghị không có sản phẩm nào được duyệt với số lượng lớn hơn 0',
      );
    }

    const delivery = await this.dataSource.transaction(async (manager) => {
      const code = await this.generateCode(manager);
      const entity = manager.create(Delivery, {
        code,
        requisitionId: requisition.id,
        warehouseId: warehouse.id,
        storeId: requisition.storeId,
        status: DeliveryStatus.PENDING,
        note: dto.note,
        createdBy: user.id,
        items: preparedItems.map((item) =>
          manager.create(DeliveryItem, item),
        ),
      });
      const savedDelivery = await manager.save(entity);

      // Chỉ chuyển trạng thái sau khi phiếu xuất được tạo thành công.
      // Việc duyệt phiếu xuất và trừ tồn kho vẫn là bước riêng.
      await manager.update(Requisition, requisition.id, {
        status: RequisitionStatus.DELIVERY_CREATED,
      });

      return savedDelivery;
    });

    return this.findOne(delivery.id, user);
  }

  async approve(id: number, user: AuthUser) {
    const delivery = await this.deliveryRepository.findOne({
      where: { id },
      relations: { items: true },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
    if (delivery.status !== DeliveryStatus.PENDING) {
      throw new BadRequestException('Chỉ duyệt được phiếu đang chờ duyệt');
    }

    await this.dataSource.transaction(async (manager) => {
      for (const item of delivery.items) {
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

      await manager.update(Requisition, delivery.requisitionId, {
        status: RequisitionStatus.FULFILLED,
      });
    });

    return this.findOne(id, user);
  }

  /**
   * Ghi nhận số lượng thực tế cửa hàng đã nhận từ phiếu xuất.
   * Chỉ cửa hàng được gán mới xác nhận được phiếu của cửa hàng đó; số thực nhận
   * nhỏ hơn số xuất được lưu để kho tạo phiếu xuất bổ sung cho phần thiếu/hỏng.
   */
  async confirm(id: number, dto: ConfirmDeliveryDto, user: AuthUser) {
    const delivery = await this.deliveryRepository.findOne({
      where: { id },
      relations: { items: true },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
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

    const confirmations = new Map(
      (dto.items ?? []).map((item) => [item.itemId, item]),
    );

    await this.dataSource.transaction(async (manager) => {
      for (const item of delivery.items) {
        const confirmation = confirmations.get(item.id);
        const received = confirmation?.receivedQuantity ?? item.quantity;

        if (received < 0 || received > item.quantity) {
          throw new BadRequestException(
            `Số lượng thực nhận của sản phẩm #${item.productId} phải từ 0 đến ${item.quantity}`,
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

        const receivedBaseQuantity = toBaseQuantity(
          received,
          productUnit.factor,
        );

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

      await manager.save(DeliveryItem, delivery.items);
      await manager.update(Delivery, delivery.id, {
        status: DeliveryStatus.RECEIVED,
        receivedBy: user.id,
        receivedAt: new Date(),
        note: dto.note ?? delivery.note,
      });
    });

    return this.findOne(id, user);
  }

  async supplement(id: number, dto: SupplementDeliveryDto, user: AuthUser) {
    const delivery = await this.deliveryRepository.findOne({
      where: { id },
      relations: { items: true },
    });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
    if (delivery.status !== DeliveryStatus.RECEIVED) {
      throw new BadRequestException(
        'Chỉ tạo phiếu bổ sung từ phiếu đã được cửa hàng xác nhận',
      );
    }

    const preparedItems: Partial<DeliveryItem>[] = [];
    for (const item of delivery.items) {
      const shipped = item.quantity;
      const received = item.receivedQuantity ?? shipped;
      const shortage = shipped - received;
      if (shortage <= 0) continue;

      const productUnit = await this.productUnitRepository.findOne({
        where: { productId: item.productId, unitId: item.unitId },
      });
      if (!productUnit) {
        throw new BadRequestException(
          `Không tìm thấy cấu hình đơn vị của sản phẩm #${item.productId}`,
        );
      }

      preparedItems.push({
        productId: item.productId,
        unitId: item.unitId,
        quantity: shortage,
        baseQuantity: toBaseQuantity(shortage, productUnit.factor),
      });
    }

    if (preparedItems.length === 0) {
      throw new BadRequestException(
        'Phiếu này không có hàng thiếu để xuất bổ sung',
      );
    }

    const supplement = await this.dataSource.transaction(async (manager) => {
      const code = await this.generateCode(manager);
      const entity = manager.create(Delivery, {
        code,
        requisitionId: delivery.requisitionId,
        warehouseId: delivery.warehouseId,
        storeId: delivery.storeId,
        parentDeliveryId: delivery.id,
        status: DeliveryStatus.PENDING,
        note: dto.note ?? `Xuất bổ sung cho phiếu ${delivery.code}`,
        createdBy: user.id,
        items: preparedItems.map((item) =>
          manager.create(DeliveryItem, item),
        ),
      });
      return manager.save(entity);
    });

    return this.findOne(supplement.id, user);
  }

  async cancel(id: number, user: AuthUser) {
    const delivery = await this.deliveryRepository.findOne({ where: { id } });
    if (!delivery) {
      throw new NotFoundException('Không tìm thấy phiếu xuất kho');
    }
    if (delivery.status !== DeliveryStatus.PENDING) {
      throw new BadRequestException('Chỉ huỷ được phiếu đang chờ duyệt');
    }

    delivery.status = DeliveryStatus.CANCELLED;
    await this.deliveryRepository.save(delivery);

    return this.findOne(id, user);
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
  }

  private async generateCode(manager: EntityManager) {
    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(
      2,
      '0',
    )}${String(now.getDate()).padStart(2, '0')}`;
    const prefix = `PX${datePart}`;

    const count = await manager.count(Delivery, {
      where: { code: Like(`${prefix}%`) },
    });

    return `${prefix}${String(count + 1).padStart(3, '0')}`;
  }
}
