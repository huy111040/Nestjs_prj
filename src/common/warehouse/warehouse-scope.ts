/**
 * Helper phạm vi kho dùng chung cho mọi service (multi-warehouse — phương án B).
 *
 * Nguyên tắc: nguồn `warehouseId` cho thao tác ghi luôn do server quyết định,
 * client không được ghi đè với role cửa hàng/QL kho. Ba hàm thuần (không phụ
 * thuộc Nest context) để dễ unit-test:
 *
 * - `resolveWarehouseForWrite`: quyết định kho đích cho thao tác ghi theo vai trò.
 * - `assertWarehouseAccess`: chặn QL kho đọc/duyệt tài liệu của kho khác.
 * - `buildWarehouseScope`: rang phạm vi lọc `warehouseId` cho truy vấn danh sách.
 */

import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { LocationType } from '../enums/location-type.enum';
import { Role } from '../enums/role.enum';

/** Repository hoặc EntityManager của bảng locations — cả hai đều dùng được để tra kho/cửa hàng. */
export type LocationFinder = Repository<Location> | EntityManager;

const MSG_FORBIDDEN_WAREHOUSE = 'Bạn chỉ có thể thao tác trên kho được giao';
const MSG_NO_WAREHOUSE_ASSIGNED = 'Quản lý kho chưa được gán kho';

async function findLocationById(
  finder: LocationFinder,
  id: number,
): Promise<Location | null> {
  // Repository và EntityManager có signature findOne khác nhau nên phải phân nhánh.
  return finder instanceof Repository
    ? finder.findOne({ where: { id } })
    : finder.findOne(Location, { where: { id } });
}

/**
 * Kiểm tra id có phải kho WAREHOUSE còn hoạt động hay không, dùng chung cho
 * mọi nơi suy kho (resolveWarehouseForWrite, rule phục vụ...). Không bao giờ
 * chọn "kho đầu tiên" — nguồn id luôn do caller quyết định.
 */
export async function requireActiveWarehouse(
  finder: LocationFinder,
  warehouseId: number,
): Promise<Location> {
  const warehouse = await findLocationById(finder, warehouseId);
  if (!warehouse) {
    throw new BadRequestException('Kho không tồn tại');
  }
  if (warehouse.type !== LocationType.WAREHOUSE) {
    throw new BadRequestException('Địa điểm chỉ định không phải là kho');
  }
  if (!warehouse.isActive) {
    throw new BadRequestException('Kho không còn hoạt động');
  }
  return warehouse;
}

/**
 * Chặn truy cập ngang kho: WAREHOUSE_MANAGER chỉ được chạm vào tài liệu của
 * chính kho mình quản lý (`user.locationId`). Vai trò khác không bị giới hạn
 * theo kho ở mức này (ADMIN xem toàn hệ thống, role cửa hàng scope theo store).
 *
 * Tài liệu chưa có `warehouseId` (null) cũng bị chặn với QL kho để không
 * lọt vào tay người không đủ thẩm quyền.
 */
export function assertWarehouseAccess(
  user: AuthUser,
  warehouseId?: number | null,
): void {
  if (user.role !== Role.WAREHOUSE_MANAGER) {
    return;
  }
  if (
    !user.locationId ||
    warehouseId === undefined ||
    warehouseId === null ||
    warehouseId !== user.locationId
  ) {
    throw new ForbiddenException(MSG_FORBIDDEN_WAREHOUSE);
  }
}

/**
 * Rang phạm vi lọc `warehouseId` cho truy vấn danh sách:
 *
 * - WAREHOUSE_MANAGER → luôn ép về `user.locationId` (bỏ qua yêu cầu từ client).
 * - ADMIN → dùng `requestedWarehouseId` (undefined = không lọc).
 * - Role cửa hàng → kho phục vụ của cửa hàng họ; service đã tra
 *   `locations.warehouse_id` theo `user.locationId` và truyền vào
 *   `storeWarehouseId` (chưa có = chưa gán, không lọc theo kho).
 */
export function buildWarehouseScope(
  user: AuthUser,
  requestedWarehouseId?: number,
  storeWarehouseId?: number | null,
): number | undefined {
  if (user.role === Role.WAREHOUSE_MANAGER) {
    if (!user.locationId) {
      throw new BadRequestException(MSG_NO_WAREHOUSE_ASSIGNED);
    }
    return user.locationId;
  }
  if (user.role === Role.ADMIN) {
    return requestedWarehouseId;
  }
  return storeWarehouseId ?? undefined;
}

/**
 * Quyết định kho đích cho thao tác ghi, theo bảng phân quyền:
 *
 * | Role                      | Nguồn                                            |
 * |---------------------------|--------------------------------------------------|
 * | ADMIN                     | `requestedWarehouseId`; thiếu thì suy từ        |
 * |                           | `store.warehouseId`; vẫn thiếu → 400            |
 * | WAREHOUSE_MANAGER         | `user.locationId` (bắt buộc); truyền khác → 403 |
 * | STORE_MANAGER/STORE_STAFF | `store.warehouseId`; truyền khác → 403          |
 *
 * Kho suy ra luôn được kiểm tra tồn tại, đúng loại WAREHOUSE và còn active;
 * sai thì 400. Trả về thực thể `Location` của kho để service dùng tiếp.
 *
 * @param finder Repository/EntityManager để tra locations.
 * @param user Người dùng thực hiện thao tác.
 * @param requestedWarehouseId Kho do client yêu cầu (nếu có).
 * @param storeId Cửa hàng liên quan (nếu có) — dùng để suy kho cho ADMIN,
 *   và là nguồn bắt buộc cho role cửa hàng.
 */
export async function resolveWarehouseForWrite(
  finder: LocationFinder,
  user: AuthUser,
  requestedWarehouseId?: number,
  storeId?: number,
): Promise<Location> {
  let warehouseId: number;

  if (user.role === Role.ADMIN) {
    if (requestedWarehouseId) {
      warehouseId = requestedWarehouseId;
    } else if (storeId) {
      const store = await findLocationById(finder, storeId);
      if (!store) {
        throw new BadRequestException('Cửa hàng không tồn tại');
      }
      if (!store.warehouseId) {
        throw new BadRequestException(
          'Cửa hàng chưa được gán kho phục vụ',
        );
      }
      warehouseId = store.warehouseId;
    } else {
      throw new BadRequestException('Phải chọn kho');
    }
  } else if (user.role === Role.WAREHOUSE_MANAGER) {
    if (!user.locationId) {
      throw new BadRequestException(MSG_NO_WAREHOUSE_ASSIGNED);
    }
    if (requestedWarehouseId && requestedWarehouseId !== user.locationId) {
      throw new ForbiddenException(MSG_FORBIDDEN_WAREHOUSE);
    }
    warehouseId = user.locationId;
  } else {
    // STORE_MANAGER / STORE_STAFF: kho luôn suy từ cửa hàng, không cho chọn.
    if (!storeId) {
      throw new BadRequestException('Thiếu cửa hàng để xác định kho');
    }
    if (!user.locationId || user.locationId !== storeId) {
      throw new ForbiddenException(
        'Bạn chỉ có thể thao tác cho cửa hàng của mình',
      );
    }
    const store = await findLocationById(finder, storeId);
    if (!store || store.type !== LocationType.STORE) {
      throw new BadRequestException('Cửa hàng không tồn tại');
    }
    if (!store.warehouseId) {
      throw new BadRequestException(
        'Cửa hàng chưa được gán kho phục vụ',
      );
    }
    if (requestedWarehouseId && requestedWarehouseId !== store.warehouseId) {
      throw new ForbiddenException(
        'Cửa hàng không được chọn kho phục vụ khác',
      );
    }
    warehouseId = store.warehouseId;
  }

  return requireActiveWarehouse(finder, warehouseId);
}