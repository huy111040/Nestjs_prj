/**
 * Nghiệp vụ bán hàng tại quầy: mỗi lần lưu là một hoá đơn, đơn giá được snapshot
 * theo ĐVT nên doanh thu lịch sử không đổi khi sửa giá, tồn cửa hàng bị trừ trong
 * cùng transaction; huỷ phiếu thì hoàn tồn và lưu dấu vết kiểm toán.
 */

import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { createIdempotently } from '../../common/idempotency/idempotency.service';
import { LocationType } from '../../common/enums/location-type.enum';
import { Role } from '../../common/enums/role.enum';
import { SaleStatus } from '../../common/enums/sale-status.enum';
import { calculateRevenue, roundMoney } from '../../common/utils/revenue';
import { generateDocumentCode } from '../../common/utils/document-code';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { Inventory } from '../../entities/inventory.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { SaleItem } from '../../entities/sale-item.entity';
import { Sale } from '../../entities/sale.entity';
import { User } from '../../entities/user.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { EventsService } from '../events/events.service';
import { CancelSaleDto } from './dto/cancel-sale.dto';
import { CreateSaleDto } from './dto/create-sale.dto';
import { QuerySalesDto } from './dto/query-sales.dto';
import { QuerySellersDto } from './dto/query-sellers.dto';

@Injectable()
export class SalesService {
  constructor(
    @InjectRepository(Sale)
    private readonly saleRepository: Repository<Sale>,
    @InjectRepository(SaleItem)
    private readonly itemRepository: Repository<SaleItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    @InjectRepository(Inventory)
    private readonly inventoryRepository: Repository<Inventory>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly inventoriesService: InventoriesService,
    private readonly dataSource: DataSource,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  /**
   * Truy vấn danh sách phiếu bán theo phạm vi của người dùng.
   *
   * Quy tắc phạm vi:
   * - Nhân viên bán hàng: chỉ thấy phiếu do chính mình tạo tại cửa hàng được gán.
   *   Không nhận tham số storeId/createdBy từ request để không thể mở rộng phạm vi.
   * - Quản lý cửa hàng: thấy toàn bộ phiếu của cửa hàng mình, có thể lọc thêm
   *   theo nhân viên bán để đối soát cuối ngày.
   * - Quản trị viên và quản lý kho: xem toàn hệ thống, có thể lọc theo cửa hàng.
   */
  async findAll(query: QuerySalesDto, user: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .leftJoinAndSelect('sale.store', 'store')
      .leftJoinAndSelect('sale.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('product.baseUnit', 'baseUnit')
      .leftJoinAndSelect('item.unit', 'unit')
      .orderBy('sale.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    // Gắn phạm vi dữ liệu theo vai trò trước khi áp dụng bộ lọc của người dùng.
    if (user.role === Role.STORE_STAFF) {
      this.assertStoreAccount(user);
      qb.andWhere('sale.storeId = :storeId', { storeId: user.locationId });
      qb.andWhere('sale.createdBy = :createdBy', { createdBy: user.id });
    } else if (user.role === Role.STORE_MANAGER) {
      this.assertStoreAccount(user);
      qb.andWhere('sale.storeId = :storeId', { storeId: user.locationId });
      if (query.createdBy) {
        qb.andWhere('sale.createdBy = :createdBy', {
          createdBy: query.createdBy,
        });
      }
    } else if (query.storeId) {
      qb.andWhere('sale.storeId = :storeId', { storeId: query.storeId });
      if (query.createdBy) {
        qb.andWhere('sale.createdBy = :createdBy', {
          createdBy: query.createdBy,
        });
      }
    } else if (query.createdBy) {
      qb.andWhere('sale.createdBy = :createdBy', {
        createdBy: query.createdBy,
      });
    }

    if (query.status) {
      qb.andWhere('sale.status = :status', { status: query.status });
    }
    if (query.from) {
      qb.andWhere('sale.saleDate >= :from', {
        from: this.toDateString(query.from),
      });
    }
    if (query.to) {
      qb.andWhere('sale.saleDate <= :to', {
        to: this.toDateString(query.to),
      });
    }
    if (query.search) {
      qb.andWhere('(sale.code LIKE :search OR sale.note LIKE :search)', {
        search: `%${query.search}%`,
      });
    }

    const [items, total] = await qb.getManyAndCount();
    await this.attachCreators(items);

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
    const sale = await this.saleRepository.findOne({
      where: { id },
      relations: {
        store: true,
        items: {
          product: { baseUnit: true, category: true },
          unit: true,
        },
      },
    });
    if (!sale) {
      throw new NotFoundException('Không tìm thấy phiếu bán hàng');
    }

    this.assertCanView(sale, user);
    await this.attachCreators([sale]);
    return sale;
  }

  /**
   * Danh sách mặt hàng được phép chọn khi lập đơn bán tại cửa hàng.
   *
   * Chỉ trả sản phẩm đang kinh doanh và còn tồn dương tại đúng cửa hàng của
   * người dùng, kèm theo từng ĐVT còn đủ số lượng để bán. Nhờ vậy giao diện
   * không hiển thị mặt hàng đã hết hoặc mặt hàng của cửa hàng khác, và nhân
   * viên không thể chọn một ĐVT vượt quá tồn kho hiện có.
   */
  async findSellableProducts(user: AuthUser) {
    this.assertStoreAccount(user);

    const inventories = await this.inventoryRepository.find({
      where: { locationId: user.locationId as number },
      relations: {
        product: {
          baseUnit: true,
          productUnits: { unit: true },
        },
      },
    });

    return inventories
      .filter(
        (row) =>
          row.product?.isActive === true && Number(row.quantity) > 0,
      )
      .map((row) => {
        const available = Number(row.quantity);
        return {
          productId: row.product.id,
          sku: row.product.sku,
          name: row.product.name,
          baseUnitName: row.product.baseUnit?.name,
          availableQuantity: available,
          productUnits: (row.product.productUnits || [])
            .map((config) => ({
              unitId: config.unitId,
              unitName: config.unit?.name,
              factor: config.factor,
              price: config.price,
              // Số ĐVT tối đa bán được, làm tròn xuống để không vượt tồn thực tế.
              availableInUnit:
                config.factor > 0
                  ? Math.floor(available / config.factor)
                  : 0,
            }))
            .filter((config) => config.availableInUnit > 0)
            .sort((a, b) => a.factor - b.factor),
        };
      })
      .filter((item) => item.productUnits.length > 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }

  /**
   * Tạo phiếu bán (một hoá đơn) và ghi nhận sản lượng bán ra của cửa hàng.
   * Giá của từng dòng được lấy từ cấu hình ĐVT tại thời điểm tạo phiếu và lưu
   * làm giá snapshot, nên doanh thu không thay đổi khi giá sản phẩm được sửa sau này.
   * Toàn bộ phiếu bán, dòng bán và giao dịch trừ tồn được thực hiện trong transaction
   * để nếu tồn kho không đủ thì không tạo phiếu bán thành công một nửa.
   *
   * Cửa hàng luôn lấy từ tài khoản đăng nhập, không lấy từ dữ liệu gửi lên, nhằm
   * ngăn nhân viên tạo đơn cho cửa hàng khác.
   */
  async create(dto: CreateSaleDto, user: AuthUser, idempotencyKey?: string) {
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
    const totalRevenue = preparedItems.reduce(
      (sum, item) => sum + item.revenue,
      0,
    );
    let createdNow = false;

    const id = await createIdempotently(
      this.dataSource,
      { scope: 'sales:create', actorId: user.id, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const code = await generateDocumentCode(manager, Sale, 'BH');
      const entity = manager.create(Sale, {
        code,
        storeId: store.id,
        saleDate: dto.saleDate
          ? this.toDateString(dto.saleDate)
          : this.todayString(),
        status: SaleStatus.RECORDED,
        totalRevenue: roundMoney(totalRevenue),
        note: dto.note,
        createdBy: user.id,
        items: preparedItems.map((item) => manager.create(SaleItem, item)),
      });
      const saved = await manager.save(entity);

      for (const item of [...preparedItems].sort((a, b) => a.productId - b.productId)) {
        await this.inventoriesService.adjustStock(manager, {
          locationId: store.id,
          productId: item.productId,
          quantityChange: -item.baseQuantity,
          type: InventoryTransactionType.SALE,
          refType: 'SALE',
          refId: saved.id,
          note: `Bán hàng theo phiếu ${code}`,
          createdBy: user.id,
        });
      }

      return saved;
      },
    );

    const sale = await this.findOne(id, user);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'sales',
        action: 'created',
        id: sale.id,
        code: sale.code,
        storeId: sale.storeId,
        storeName: sale.store?.name ?? null,
        actorId: user.id,
      });
    }
    return sale;
  }

  /**
   * Huỷ phiếu bán và hoàn tồn kho.
   *
   * Quản trị viên và quản lý cửa hàng được huỷ; quản lý cửa hàng chỉ huỷ được
   * phiếu của cửa hàng mình. Nhân viên bán hàng không có quyền này để tránh tự
   * bán rồi tự hoàn tồn làm sai lệch số liệu.
   *
   * Lý do huỷ là bắt buộc và được lưu cùng người huỷ, thời điểm huỷ để phục vụ
   * kiểm toán, vì thao tác này vừa hoàn tồn vừa loại phiếu khỏi doanh thu.
   */
  async cancel(id: number, dto: CancelSaleDto, user: AuthUser) {
    const reason = dto.reason.trim();
    if (reason.length < 3) {
      throw new BadRequestException('Vui lòng nhập lý do huỷ phiếu');
    }

    await this.dataSource.transaction(async (manager) => {
      const sale = await manager.findOne(Sale, {
        where: { id },
        relations: { items: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!sale) {
        throw new NotFoundException('Không tìm thấy phiếu bán hàng');
      }

      if (
        user.role === Role.STORE_MANAGER &&
        (!user.locationId || sale.storeId !== user.locationId)
      ) {
        throw new ForbiddenException(
          'Bạn chỉ được huỷ phiếu bán của cửa hàng mình',
        );
      }
      if (sale.status !== SaleStatus.RECORDED) {
        throw new BadRequestException('Chỉ huỷ được phiếu bán đã ghi nhận');
      }

      for (const item of sale.items.sort((a, b) => a.productId - b.productId)) {
        await this.inventoriesService.adjustStock(manager, {
          locationId: sale.storeId,
          productId: item.productId,
          quantityChange: item.baseQuantity,
          type: InventoryTransactionType.SALE,
          refType: 'SALE',
          refId: sale.id,
          note: `Hoàn tồn do huỷ phiếu bán ${sale.code}: ${reason}`,
          createdBy: user.id,
        });
      }

      const result = await manager.update(Sale, { id: sale.id, status: SaleStatus.RECORDED }, {
        status: SaleStatus.CANCELLED,
        cancelReason: reason,
        cancelledBy: user.id,
        cancelledAt: new Date(),
      });
      if (result.affected !== 1) {
        throw new BadRequestException('Phiếu bán đã được xử lý bởi yêu cầu khác');
      }
    });

    const sale = await this.findOne(id, user);
    this.eventsService?.emit({
      module: 'sales',
      action: 'cancelled',
      id: sale.id,
      code: sale.code,
      storeId: sale.storeId,
      storeName: sale.store?.name ?? null,
      actorId: user.id,
    });
    return sale;
  }

  /**
   * Danh sách người bán thực sự đã lập phiếu bán, dùng đổ vào bộ lọc của quản lý.
   *
   * Chỉ trả những tài khoản có ít nhất một phiếu bán, nên bộ lọc không hiện người
   * chưa từng bán hàng. Quản trị viên và quản lý kho lọc được theo cửa hàng;
   * quản lý cửa hàng luôn bị ép về cửa hàng mình.
   */
  async findSellers(query: QuerySellersDto, user: AuthUser) {
    const storeId = this.resolveSellerStoreId(query.storeId, user);

    const qb = this.saleRepository
      .createQueryBuilder('sale')
      .select('DISTINCT sale.createdBy', 'createdBy');

    if (storeId) {
      qb.andWhere('sale.storeId = :storeId', { storeId });
    }

    const rows = await qb.getRawMany<{ createdBy: number }>();
    const ids = rows
      .map((row) => Number(row.createdBy))
      .filter((id) => Number.isFinite(id));
    if (!ids.length) {
      return [];
    }

    const users = await this.userRepository.find({
      where: { id: In(ids) },
      select: { id: true, username: true, fullName: true, role: true },
    });

    return users.sort((a, b) =>
      (a.fullName || a.username).localeCompare(b.fullName || b.username, 'vi'),
    );
  }

  private async prepareItems(dto: CreateSaleDto) {
    const prepared: {
      productId: number;
      unitId: number;
      quantity: number;
      baseQuantity: number;
      unitPrice: number;
      revenue: number;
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

      // Giá được snapshot để lịch sử doanh thu không đổi khi giá sản phẩm đổi.
      const revenue = calculateRevenue(item.quantity, productUnit.price);

      prepared.push({
        productId: item.productId,
        unitId: item.unitId,
        quantity: item.quantity,
        baseQuantity: toBaseQuantity(item.quantity, productUnit.factor),
        unitPrice: productUnit.price,
        revenue,
      });
    }

    return prepared;
  }

  /**
   * Kiểm tra quyền xem chi tiết một phiếu bán.
   * Nhân viên bán hàng chỉ được xem phiếu do chính mình tạo tại cửa hàng được gán;
   * quản lý cửa hàng chỉ xem phiếu của cửa hàng mình. Quản trị viên và quản lý kho
   * xem được tất cả.
   */
  private assertCanView(sale: Sale, user: AuthUser) {
    if (user.role === Role.STORE_STAFF) {
      this.assertStoreAccount(user);
      if (sale.storeId !== user.locationId || sale.createdBy !== user.id) {
        throw new ForbiddenException(
          'Bạn chỉ được xem phiếu bán do chính mình tạo tại cửa hàng của mình',
        );
      }
      return;
    }

    if (user.role === Role.STORE_MANAGER) {
      this.assertStoreAccount(user);
      if (sale.storeId !== user.locationId) {
        throw new ForbiddenException(
          'Bạn chỉ được xem phiếu bán của cửa hàng mình',
        );
      }
    }
  }

  /** Tài khoản làm việc tại cửa hàng bắt buộc phải được gán cửa hàng. */
  private assertStoreAccount(user: AuthUser) {
    if (!user.locationId) {
      throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
    }
  }

  /**
   * Xác định cửa hàng áp dụng khi lấy danh sách người bán.
   * Quản lý cửa hàng và nhân viên luôn bị ép về cửa hàng của mình;
   * quản trị viên và quản lý kho dùng tham số lọc từ request nếu có.
   */
  private resolveSellerStoreId(
    requestedStoreId: number | undefined,
    user: AuthUser,
  ): number | undefined {
    if (user.role === Role.STORE_MANAGER || user.role === Role.STORE_STAFF) {
      this.assertStoreAccount(user);
      return user.locationId as number;
    }
    return requestedStoreId;
  }

  /**
   * Bổ sung thông tin người tạo phiếu (người bán) cho danh sách/chi tiết phiếu.
   * Trả kèm vai trò để giao diện phân biệt phiếu do quản lý cửa hàng hay nhân viên
   * bán hàng lập. Chỉ lấy các trường hiển thị cần thiết, không trả về thông tin
   * nhạy cảm như mật khẩu hay refresh token.
   */
  private async attachCreators(sales: Sale[]) {
    const ids = [...new Set(sales.map((sale) => sale.createdBy))].filter(
      (id): id is number => typeof id === 'number',
    );
    if (!ids.length) {
      return;
    }

    const creators = await this.userRepository.find({
      where: { id: In(ids) },
      select: { id: true, username: true, fullName: true, role: true },
    });
    const map = new Map(creators.map((creator) => [creator.id, creator]));

    for (const sale of sales) {
      const creator = map.get(sale.createdBy);
      if (creator) {
        sale.creator = creator;
      }
    }
  }

  private toDateString(value: string) {
    return value.slice(0, 10);
  }

  private todayString() {
    return new Date().toLocaleDateString('en-CA');
  }

}
