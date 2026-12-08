/**
 * Unit test cho các helper phạm vi kho trong warehouse-scope.ts.
 *
 * Che phủ bảng quyết định của resolveWarehouseForWrite theo vai trò,
 * luật chặn ngang kho của assertWarehouseAccess và luật rang scope
 * của buildWarehouseScope. Finder được giả lập bằng object thường nên
 * đi nhánh EntityManager của findLocationById.
 */

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Location } from '../../entities/location.entity';
import { LocationType } from '../enums/location-type.enum';
import { Role } from '../enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import {
  assertWarehouseAccess,
  buildWarehouseScope,
  resolveWarehouseForWrite,
  LocationFinder,
} from './warehouse-scope';

function makeLocation(partial: Partial<Location>): Location {
  return {
    id: 1,
    code: 'KHO',
    name: 'Kho',
    type: LocationType.WAREHOUSE,
    isActive: true,
    ...partial,
  } as Location;
}

const W1 = makeLocation({ id: 1, code: 'KHO_TT', type: LocationType.WAREHOUSE });
const W2 = makeLocation({ id: 2, code: 'KHO_2', type: LocationType.WAREHOUSE });
const STORE = makeLocation({
  id: 10,
  code: 'CH01',
  type: LocationType.STORE,
  warehouseId: 1,
});

/** Finder giả lập: tra Location theo id trong map, không hiểu entity thật. */
function makeFinder(...locations: Location[]): LocationFinder {
  const map = new Map(locations.map((l) => [l.id, l]));
  return {
    findOne: jest.fn(async (_entity: unknown, options: { where: { id: number } }) =>
      map.get(options.where.id) ?? null,
    ),
  } as unknown as LocationFinder;
}

function user(role: Role, locationId?: number): AuthUser {
  return {
    id: 99,
    username: 'u',
    fullName: 'Người test',
    role,
    locationId,
  };
}

describe('assertWarehouseAccess', () => {
  it('cho qua với ADMIN và role cửa hàng dù kho khác locationId', () => {
    expect(() => assertWarehouseAccess(user(Role.ADMIN), 2)).not.toThrow();
    expect(() =>
      assertWarehouseAccess(user(Role.STORE_MANAGER, 10), 2),
    ).not.toThrow();
  });

  it('cho WAREHOUSE_MANAGER thao tác đúng kho của mình', () => {
    expect(() => assertWarehouseAccess(user(Role.WAREHOUSE_MANAGER, 1), 1)).not.toThrow();
  });

  it('chặn WAREHOUSE_MANAGER với kho khác', () => {
    expect(() => assertWarehouseAccess(user(Role.WAREHOUSE_MANAGER, 1), 2)).toThrow(
      ForbiddenException,
    );
  });

  it('chặn WAREHOUSE_MANAGER với tài liệu chưa có kho hoặc chưa gán kho', () => {
    expect(() => assertWarehouseAccess(user(Role.WAREHOUSE_MANAGER, 1), null)).toThrow();
    expect(() => assertWarehouseAccess(user(Role.WAREHOUSE_MANAGER), 1)).toThrow();
  });
});

describe('buildWarehouseScope', () => {
  it('WAREHOUSE_MANAGER luôn bị ép về kho của mình', () => {
    expect(buildWarehouseScope(user(Role.WAREHOUSE_MANAGER, 1), 2)).toBe(1);
  });

  it('ADMIN dùng warehouseId yêu cầu, undefined nếu không truyền', () => {
    expect(buildWarehouseScope(user(Role.ADMIN), 2)).toBe(2);
    expect(buildWarehouseScope(user(Role.ADMIN))).toBeUndefined();
  });

  it('role cửa hàng dùng kho phục vụ được truyền vào', () => {
    expect(buildWarehouseScope(user(Role.STORE_MANAGER, 10), 2, 1)).toBe(1);
    expect(buildWarehouseScope(user(Role.STORE_STAFF, 10), undefined, null)).toBeUndefined();
  });
});

describe('resolveWarehouseForWrite', () => {
  it('ADMIN: dùng warehouseId được chọn', async () => {
    const finder = makeFinder(W1, W2);
    const wh = await resolveWarehouseForWrite(finder, user(Role.ADMIN), 2);
    expect(wh.id).toBe(2);
  });

  it('ADMIN: thiếu warehouseId thì suy từ kho phục vụ của cửa hàng', async () => {
    const finder = makeFinder(W1, STORE);
    const wh = await resolveWarehouseForWrite(finder, user(Role.ADMIN), undefined, 10);
    expect(wh.id).toBe(1);
  });

  it('ADMIN: không có gì để suy ra → 400', async () => {
    await expect(
      resolveWarehouseForWrite(makeFinder(W1), user(Role.ADMIN)),
    ).rejects.toThrow(BadRequestException);
  });

  it('WAREHOUSE_MANAGER: dùng kho của mình, truyền khác → 403, chưa gán kho → 400', async () => {
    const finder = makeFinder(W1, W2);
    await expect(
      resolveWarehouseForWrite(finder, user(Role.WAREHOUSE_MANAGER, 1)),
    ).resolves.toMatchObject({ id: 1 });
    await expect(
      resolveWarehouseForWrite(finder, user(Role.WAREHOUSE_MANAGER, 1), 2),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      resolveWarehouseForWrite(finder, user(Role.WAREHOUSE_MANAGER)),
    ).rejects.toThrow('Quản lý kho chưa được gán kho');
  });

  it('role cửa hàng: kho suy từ store, truyền khác kho → 403', async () => {
    const finder = makeFinder(W1, W2, STORE);
    await expect(
      resolveWarehouseForWrite(finder, user(Role.STORE_MANAGER, 10), undefined, 10),
    ).resolves.toMatchObject({ id: 1 });
    await expect(
      resolveWarehouseForWrite(finder, user(Role.STORE_MANAGER, 10), 2, 10),
    ).rejects.toThrow(ForbiddenException);
  });

  it('role cửa hàng: store chưa gán kho → 400; thao tác ngoài store mình → 403', async () => {
    const noWh = makeLocation({
      id: 11,
      code: 'CH09',
      type: LocationType.STORE,
      warehouseId: null,
    });
    await expect(
      resolveWarehouseForWrite(makeFinder(W1, noWh), user(Role.STORE_MANAGER, 11), undefined, 11),
    ).rejects.toThrow('Cửa hàng chưa được gán kho phục vụ');
    await expect(
      resolveWarehouseForWrite(makeFinder(W1, STORE), user(Role.STORE_MANAGER, 10), undefined, 99),
    ).rejects.toThrow(ForbiddenException);
  });

  it('kho đích không tồn tại / sai loại / inactive → 400', async () => {
    await expect(
      resolveWarehouseForWrite(makeFinder(W1), user(Role.ADMIN), 99),
    ).rejects.toThrow(BadRequestException);
    await expect(
      resolveWarehouseForWrite(makeFinder(STORE), user(Role.ADMIN), 10),
    ).rejects.toThrow('không phải là kho');
    const inactive = makeLocation({ id: 3, code: 'KHO_3', isActive: false });
    await expect(
      resolveWarehouseForWrite(makeFinder(W1, inactive), user(Role.ADMIN), 3),
    ).rejects.toThrow('Kho không còn hoạt động');
  });
});