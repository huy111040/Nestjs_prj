/**
 * Nghiệp vụ tồn kho: đọc số tồn và lịch sử giao dịch theo phạm vi cửa hàng, đồng
 * thời cung cấp `adjustStock` - hàm duy nhất được phép thay đổi số tồn.
 *
 * adjustStock chặn tồn âm, luôn lưu theo ĐVT cơ bản và ghi kèm một dòng thẻ kho;
 * mọi module kho, trả hàng và bán hàng đều gọi hàm này bên trong transaction.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { InventoryTransaction } from '../../entities/inventory-transaction.entity';
import { Inventory } from '../../entities/inventory.entity';
import { QueryInventoriesDto } from './dto/query-inventories.dto';
import { QueryInventoryHistoryDto } from './dto/query-inventory-history.dto';

export interface AdjustStockParams {
  locationId: number;
  productId: number;
  quantityChange: number;
  type: InventoryTransactionType;
  refType?: string;
  refId?: number;
  note?: string;
  createdBy?: number;
}

@Injectable()
export class InventoriesService {
  constructor(
    @InjectRepository(Inventory)
    private readonly inventoryRepository: Repository<Inventory>,
    @InjectRepository(InventoryTransaction)
    private readonly transactionRepository: Repository<InventoryTransaction>,
  ) {}

  async findAll(query: QueryInventoriesDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const locationId = this.resolveLocationId(query.locationId, user);

    const qb = this.inventoryRepository
      .createQueryBuilder('inventory')
      .leftJoinAndSelect('inventory.location', 'location')
      .leftJoinAndSelect('inventory.product', 'product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .orderBy('inventory.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (locationId) {
      qb.andWhere('inventory.locationId = :locationId', { locationId });
    }
    if (query.productId) {
      qb.andWhere('inventory.productId = :productId', {
        productId: query.productId,
      });
    }
    if (query.search) {
      qb.andWhere('(product.name LIKE :search OR product.sku LIKE :search)', {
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

  async findHistory(query: QueryInventoryHistoryDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const locationId = this.resolveLocationId(query.locationId, user);

    const qb = this.transactionRepository
      .createQueryBuilder('transaction')
      .leftJoinAndSelect('transaction.location', 'location')
      .leftJoinAndSelect('transaction.product', 'product')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .orderBy('transaction.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (locationId) {
      qb.andWhere('transaction.locationId = :locationId', { locationId });
    }
    if (query.productId) {
      qb.andWhere('transaction.productId = :productId', {
        productId: query.productId,
      });
    }
    if (query.type) {
      qb.andWhere('transaction.type = :type', { type: query.type });
    }
    if (query.from) {
      qb.andWhere('transaction.createdAt >= :from', {
        from: new Date(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('transaction.createdAt <= :to', {
        to: new Date(query.to),
      });
    }
    if (query.search) {
      qb.andWhere('(product.name LIKE :search OR product.sku LIKE :search)', {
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

  /**
   * Cập nhật tồn kho + ghi lịch sử. Phải được gọi bên trong transaction.
   */
  /**
   * Cập nhật số tồn và ghi một dòng lịch sử giao dịch trong cùng transaction.
   * Mọi nghiệp vụ nhập, xuất, nhận, trả và bán đều đi qua hàm này để số tồn
   * luôn được lưu theo ĐVT cơ bản. Hàm kiểm tra số tồn sau giao dịch và ngăn
   * transaction tiếp tục nếu thay đổi sẽ làm tồn kho của địa điểm bị âm.
   */
  async adjustStock(manager: EntityManager, params: AdjustStockParams) {
    const key = { locationId: params.locationId, productId: params.productId };
    // The unique location/product key also serializes the first receipt of a SKU.
    await manager
      .createQueryBuilder()
      .insert()
      .into(Inventory)
      .values({ ...key, quantity: 0 })
      .orUpdate(['location_id'], ['location_id', 'product_id'])
      .updateEntity(false)
      .execute();

    const inventory = await manager.findOneOrFail(Inventory, {
      where: key,
      lock: { mode: 'pessimistic_write' },
    });

    const nextQuantity = (
      Math.round(inventory.quantity * 1000) +
      Math.round(params.quantityChange * 1000)
    ) / 1000;

    // Không cho phép một nghiệp vụ làm tồn kho bị âm.
    if (nextQuantity < 0) {
      throw new BadRequestException(
        `Tồn kho không đủ cho sản phẩm #${params.productId} tại địa điểm #${params.locationId}`,
      );
    }

    inventory.quantity = nextQuantity;
    await manager.save(inventory);

    const transaction = manager.create(InventoryTransaction, {
      locationId: params.locationId,
      productId: params.productId,
      quantityChange: params.quantityChange,
      type: params.type,
      refType: params.refType,
      refId: params.refId,
      note: params.note,
      createdBy: params.createdBy,
    });
    await manager.save(transaction);

    return inventory;
  }

  /**
   * Xác thực rằng tài khoản quản lý cửa hàng chỉ truy cập địa điểm của chính mình.
   * Nếu role STORE_MANAGER mà request truyền locationId khác sẽ không được ghi đè;
   * hàm luôn ưu tiên locationId trong hồ sơ người dùng để ngăn xem dữ liệu cửa hàng khác.
   * Nhân viên bán hàng (STORE_STAFF) cũng bị giới hạn y như vậy để chỉ tra cứu tồn
   * kho tại cửa hàng mình đang làm việc.
   * Quản lý kho (WAREHOUSE_MANAGER) có locationId trỏ tới kho của mình sẽ bị khóa
   * phạm vi vào đúng kho đó (multi-warehouse — phương án B).
   */
  private resolveLocationId(
    requestedLocationId: number | undefined,
    user: AuthUser,
  ): number | undefined {
    if (user.role === Role.STORE_MANAGER || user.role === Role.STORE_STAFF) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      return user.locationId;
    }
    if (user.role === Role.WAREHOUSE_MANAGER) {
      return user.locationId ?? requestedLocationId;
    }
    return requestedLocationId;
  }
}
