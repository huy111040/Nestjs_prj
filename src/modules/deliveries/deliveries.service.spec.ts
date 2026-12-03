import { DataSource, Repository } from 'typeorm';
import { DeliveryStatus } from '../../common/enums/delivery-status.enum';
import { Role } from '../../common/enums/role.enum';
import { DeliveryItem } from '../../entities/delivery-item.entity';
import { Delivery } from '../../entities/delivery.entity';
import { Location } from '../../entities/location.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Requisition } from '../../entities/requisition.entity';
import { InventoriesService } from '../inventories/inventories.service';
import { DeliveriesService } from './deliveries.service';

describe('DeliveriesService supplement eligibility', () => {
  function setUp(
    supplementStatus: DeliveryStatus,
    supplementReceived: number,
    primaryStatus: DeliveryStatus = DeliveryStatus.PARTIALLY_RECEIVED,
  ) {
    const item = { productId: 5, unitId: 7 };
    const approved = [
      { ...item, approvedQuantity: 0.3, approvedBaseQuantity: 0.3 },
      { ...item, approvedQuantity: 0.2, approvedBaseQuantity: 0.2 },
    ];
    const primary = {
      id: 1,
      requisitionId: 4,
      status: primaryStatus,
      requisition: { items: approved },
      items: [{ ...item, receivedBaseQuantity: 0.2 }],
    };
    const supplement = {
      id: 2,
      code: 'PX20261129002',
      parentDeliveryId: 1,
      status: supplementStatus,
      items: [{ ...item, baseQuantity: 0.3, receivedBaseQuantity: supplementReceived }],
    };
    const repository = {
      findOne: jest.fn().mockResolvedValue(primary),
      find: jest.fn().mockResolvedValue([primary, supplement]),
    };

    return new DeliveriesService(
      repository as unknown as Repository<Delivery>,
      {} as Repository<DeliveryItem>,
      {} as Repository<Requisition>,
      {} as Repository<Location>,
      {} as Repository<ProductUnit>,
      {} as InventoriesService,
      {} as DataSource,
    );
  }

  const user = { id: 1, username: 'admin', fullName: 'Admin', role: Role.ADMIN };

  it.each([DeliveryStatus.PENDING, DeliveryStatus.APPROVED])(
    'exposes the open supplement in state %s',
    async (status) => {
      const result = await setUp(status, 0).findOne(1, user);
      expect(result.canCreateSupplement).toBe(false);
      expect(result.openSupplement).toEqual({ id: 2, code: 'PX20261129002' });
    },
  );

  it('allows another supplement after a short supplemental receipt', async () => {
    const result = await setUp(DeliveryStatus.PARTIALLY_RECEIVED, 0.1).findOne(
      1,
      user,
    );
    expect(result.canCreateSupplement).toBe(true);
    expect(result.openSupplement).toBeNull();
  });

  it('supports legacy primary deliveries stored as RECEIVED with shortages', async () => {
    const result = await setUp(
      DeliveryStatus.PARTIALLY_RECEIVED,
      0.1,
      DeliveryStatus.RECEIVED,
    ).findOne(1, user);
    expect(result.canCreateSupplement).toBe(true);
    expect(result.openSupplement).toBeNull();
  });

  it('clears the shortage after receipt of the complete approved quantity', async () => {
    const result = await setUp(DeliveryStatus.RECEIVED, 0.3).findOne(1, user);
    expect(result.canCreateSupplement).toBe(false);
    expect(result.openSupplement).toBeNull();
  });
});
