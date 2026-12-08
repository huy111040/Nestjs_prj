import { firstValueFrom, take, toArray } from 'rxjs';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { EventsService } from './events.service';

describe('EventsService', () => {
  let service: EventsService;

  beforeEach(() => {
    service = new EventsService();
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('delivers all domain events to ADMIN and WAREHOUSE_MANAGER', async () => {
    const admin = { id: 1, role: Role.ADMIN } as AuthUser;
    const warehouse = { id: 2, role: Role.WAREHOUSE_MANAGER, locationId: 1 } as AuthUser;

    const adminEvents = firstValueFrom(service.streamFor(admin).pipe(take(2), toArray()));
    const warehouseEvents = firstValueFrom(service.streamFor(warehouse).pipe(take(2), toArray()));

    service.emit({
      module: 'requisitions',
      action: 'created',
      id: 10,
      code: 'DN20261203001',
      storeId: 2,
      storeName: 'CH01',
      actorId: 3,
    });
    service.emit({
      module: 'stock-imports',
      action: 'created',
      id: 11,
      code: 'PN20261203001',
      storeId: 1,
      storeName: 'KHO_TT',
      actorId: 2,
    });

    const [adminBatch, warehouseBatch] = await Promise.all([adminEvents, warehouseEvents]);
    expect(adminBatch.map((item) => (item.data as { code: string }).code)).toEqual([
      'DN20261203001',
      'PN20261203001',
    ]);
    expect(warehouseBatch.map((item) => item.type)).toEqual([
      'domain-event',
      'domain-event',
    ]);
  });

  it('scopes STORE_MANAGER and STORE_STAFF streams to their assigned store', async () => {
    const ch01Manager = { id: 3, role: Role.STORE_MANAGER, locationId: 2 } as AuthUser;
    const ch01Staff = { id: 6, role: Role.STORE_STAFF, locationId: 2 } as AuthUser;

    const managerStream = firstValueFrom(service.streamFor(ch01Manager).pipe(take(1)));
    const staffStream = firstValueFrom(service.streamFor(ch01Staff).pipe(take(1)));

    // Different store and warehouse-only stock import must be filtered out.
    service.emit({
      module: 'stock-imports',
      action: 'created',
      id: 1,
      code: 'PN20261203001',
      storeId: 1,
      actorId: 2,
    });
    service.emit({
      module: 'requisitions',
      action: 'created',
      id: 2,
      code: 'DN20261203002',
      storeId: 3,
      actorId: 4,
    });
    service.emit({
      module: 'sales',
      action: 'created',
      id: 3,
      code: 'BH20261203001',
      storeId: 3,
      actorId: 8,
    });
    service.emit({
      module: 'requisitions',
      action: 'approved',
      id: 4,
      code: 'DN20261203004',
      storeId: 2,
      actorId: 2,
    });
    service.emit({
      module: 'sales',
      action: 'created',
      id: 5,
      code: 'BH20261203005',
      storeId: 2,
      actorId: 7,
    });

    const [managerMessage, staffMessage] = await Promise.all([managerStream, staffStream]);
    expect((managerMessage.data as { code: string }).code).toBe('DN20261203004');
    expect((staffMessage.data as { code: string }).code).toBe('BH20261203005');
  });
});

