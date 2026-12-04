/**
 * Nghiệp vụ nhập kho: chỉ cho nhập vào kho trung tâm, quy đổi số lượng về ĐVT cơ
 * bản, sinh mã PN + ngày và cộng tồn kho kèm ghi thẻ kho trong một transaction.
 */

import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { InventoryTransactionType } from '../../common/enums/inventory-transaction-type.enum';
import { createIdempotently } from '../../common/idempotency/idempotency.service';
import { LocationType } from '../../common/enums/location-type.enum';
import { generateDocumentCode } from '../../common/utils/document-code';
import { toBaseQuantity } from '../../common/utils/unit-conversion';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { StockImportItem } from '../../entities/stock-import-item.entity';
import { StockImport } from '../../entities/stock-import.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { EventsService } from '../events/events.service';
import { CreateStockImportDto } from './dto/create-stock-import.dto';
import { QueryStockImportsDto } from './dto/query-stock-imports.dto';

@Injectable()
export class StockImportsService {
  constructor(
    @InjectRepository(StockImport)
    private readonly importRepository: Repository<StockImport>,
    @InjectRepository(StockImportItem)
    private readonly itemRepository: Repository<StockImportItem>,
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    @InjectRepository(ProductUnit)
    private readonly productUnitRepository: Repository<ProductUnit>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
    private readonly inventoriesService: InventoriesService,
    private readonly dataSource: DataSource,
    @Optional() private readonly eventsService?: EventsService,
  ) {}

  async findAll(query: QueryStockImportsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.importRepository
      .createQueryBuilder('import')
      .leftJoinAndSelect('import.location', 'location')
      .leftJoinAndSelect('import.items', 'item')
      .leftJoinAndSelect('item.product', 'product')
      .leftJoinAndSelect('item.unit', 'unit')
      .orderBy('import.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.locationId) {
      qb.andWhere('import.locationId = :locationId', {
        locationId: query.locationId,
      });
    }
    if (query.search) {
      qb.andWhere('(import.code LIKE :search OR import.note LIKE :search)', {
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
    const stockImport = await this.importRepository.findOne({
      where: { id },
      relations: {
        location: true,
        items: { product: true, unit: true },
      },
    });
    if (!stockImport) {
      throw new NotFoundException('Không tìm thấy phiếu nhập kho');
    }
    return stockImport;
  }

  async create(dto: CreateStockImportDto, userId: number, idempotencyKey?: string) {
    const location = await this.locationRepository.findOne({
      where: { id: dto.locationId },
    });
    if (!location) {
      throw new BadRequestException('Kho không tồn tại');
    }
    if (location.type !== LocationType.WAREHOUSE) {
      throw new BadRequestException('Chỉ được nhập kho vào kho trung tâm');
    }

    const preparedItems = await this.prepareItems(dto);
    let createdNow = false;

    const id = await createIdempotently(
      this.dataSource,
      { scope: 'stock-imports:create', actorId: userId, key: idempotencyKey, payload: dto },
      async (manager) => {
      createdNow = true;
      const code = await generateDocumentCode(manager, StockImport, 'PN');

      const importEntity = manager.create(StockImport, {
        code,
        locationId: dto.locationId,
        note: dto.note,
        createdBy: userId,
      });
      await manager.save(importEntity);

      const itemEntities = preparedItems.map((item) =>
        manager.create(StockImportItem, {
          importId: importEntity.id,
          productId: item.productId,
          unitId: item.unitId,
          quantity: item.quantity,
          baseQuantity: item.baseQuantity,
        }),
      );
      await manager.save(itemEntities);

      for (const item of [...preparedItems].sort((a, b) => a.productId - b.productId)) {
        await this.inventoriesService.adjustStock(manager, {
          locationId: dto.locationId,
          productId: item.productId,
          quantityChange: item.baseQuantity,
          type: InventoryTransactionType.IMPORT,
          refType: 'STOCK_IMPORT',
          refId: importEntity.id,
          note: `Nhập kho theo phiếu ${code}`,
          createdBy: userId,
        });
      }

      return importEntity;
      },
    );

    const stockImport = await this.findOne(id);
    if (createdNow) {
      this.eventsService?.emit({
        module: 'stock-imports',
        action: 'created',
        id: stockImport.id,
        code: stockImport.code,
        storeId: stockImport.locationId,
        storeName: stockImport.location?.name ?? null,
        actorId: userId,
      });
    }
    return stockImport;
  }

  private async prepareItems(dto: CreateStockImportDto) {
    const prepared: {
      productId: number;
      unitId: number;
      quantity: number;
      baseQuantity: number;
    }[] = [];

    for (const item of dto.items) {
      const product = await this.productRepository.findOne({
        where: { id: item.productId },
      });
      if (!product) {
        throw new BadRequestException(
          `Sản phẩm #${item.productId} không tồn tại`,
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

}
