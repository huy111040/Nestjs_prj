import { BadRequestException } from '@nestjs/common';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { RequisitionStatus } from '../../common/enums/requisition-status.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { RequisitionItem } from '../../entities/requisition-item.entity';
import { Requisition } from '../../entities/requisition.entity';
import { WarehouseRulesService } from '../warehouse-rules/warehouse-rules.service';
import { RequisitionsService } from './requisitions.service';

describe('RequisitionsService.approve', () => {
  it('rejects approval when every line has zero approved quantity', async () => {
    const manager = {
      findOne: jest.fn().mockResolvedValue({
        id: 1,
        status: RequisitionStatus.PENDING,
        // Multi-warehouse: đề nghị thuộc kho của người duyệt để vượt qua
        // assertWarehouseAccess trước khi tới bước kiểm tổng lượng duyệt.
        warehouseId: 7,
      }),
      findBy: jest.fn().mockResolvedValue([
        { id: 11, productId: 1, unitId: 1, quantity: 4 },
        { id: 12, productId: 2, unitId: 1, quantity: 2 },
      ]),
      findOneBy: jest.fn().mockResolvedValue({ factor: 1 }),
      save: jest.fn(),
      update: jest.fn(),
    };
    const dataSource = {
      transaction: jest.fn((callback: (transactionManager: EntityManager) => unknown) =>
        callback(manager as unknown as EntityManager),
      ),
    };
    const service = new RequisitionsService(
      {} as Repository<Requisition>,
      {} as Repository<RequisitionItem>,
      {} as Repository<Product>,
      {} as Repository<ProductUnit>,
      {} as Repository<Location>,
      dataSource as unknown as DataSource,
      {} as WarehouseRulesService,
    );
    const user = {
      id: 2,
      role: Role.WAREHOUSE_MANAGER,
      locationId: 7,
    } as AuthUser;

    await expect(service.approve(1, {
      items: [
        { itemId: 11, approvedQuantity: 0 },
        { itemId: 12, approvedQuantity: 0 },
      ],
    }, user)).rejects.toThrow(
      new BadRequestException(
        'Không thể duyệt đề nghị với tổng số lượng bằng 0. Vui lòng chọn “Từ chối đề nghị” nếu không cấp hàng.',
      ),
    );

    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.update).not.toHaveBeenCalled();
  });
});
