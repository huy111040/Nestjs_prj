/**
 * Nghiệp vụ địa điểm: giới hạn quản lý/nhân viên cửa hàng chỉ thấy cửa hàng của
 * mình, chặn trùng mã và ngừng hoạt động thay vì xoá cứng để giữ lịch sử.
 */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LocationType } from '../../common/enums/location-type.enum';
import { Role } from '../../common/enums/role.enum';
import { AuthUser } from '../../decorators/current-user.decorator';
import { Location } from '../../entities/location.entity';
import { CreateLocationDto } from './dto/create-location.dto';
import { QueryLocationsDto } from './dto/query-locations.dto';
import { UpdateLocationDto } from './dto/update-location.dto';

@Injectable()
export class LocationsService {
  constructor(
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
  ) {}

  /**
   * Liệt kê kho/cửa hàng theo phạm vi được phép xem.
   * Quản lý cửa hàng và nhân viên bán hàng chỉ thấy đúng cửa hàng được gán,
   * nhằm tránh lộ danh sách toàn bộ kho và cửa hàng khác trong hệ thống.
   */
  async findAll(query: QueryLocationsDto, user?: AuthUser) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.locationRepository
      .createQueryBuilder('location')
      .leftJoinAndSelect('location.warehouse', 'warehouse')
      .orderBy('location.id', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const scopedLocationId = this.resolveScopedLocationId(user);
    if (scopedLocationId) {
      qb.andWhere('location.id = :scopedLocationId', { scopedLocationId });
    }

    if (query.search) {
      qb.andWhere('(location.name LIKE :search OR location.code LIKE :search)', {
        search: `%${query.search}%`,
      });
    }
    if (query.type) {
      qb.andWhere('location.type = :type', { type: query.type });
    }
    if (query.warehouseId) {
      qb.andWhere('location.warehouseId = :warehouseId', {
        warehouseId: query.warehouseId,
      });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('location.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    const [items, total] = await qb.getManyAndCount();

    return {
      // Kèm warehouseCode/warehouseName phẳng để frontend hiển thị cột kho
      // mà không phải đi sâu vào quan hệ warehouse.
      items: items.map((location) => ({
        ...location,
        warehouseCode: location.warehouse?.code ?? null,
        warehouseName: location.warehouse?.name ?? null,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Xem chi tiết một kho/cửa hàng.
   * Tài khoản thuộc cửa hàng không được xem địa điểm ngoài cửa hàng của mình,
   * kể cả khi tự gọi API với id khác trên giao diện.
   */
  async findOne(id: number, user?: AuthUser) {
    const scopedLocationId = this.resolveScopedLocationId(user);
    if (scopedLocationId && scopedLocationId !== id) {
      throw new ForbiddenException(
        'Bạn chỉ được xem thông tin cửa hàng của mình',
      );
    }

    const location = await this.locationRepository.findOne({
      where: { id },
    });
    if (!location) {
      throw new NotFoundException('Không tìm thấy kho/cửa hàng');
    }
    return location;
  }

  async findByType(type: LocationType) {
    return this.locationRepository.find({
      where: { type, isActive: true },
      order: { id: 'ASC' },
    });
  }

  async create(dto: CreateLocationDto) {
    const exists = await this.locationRepository.findOne({
      where: { code: dto.code },
    });
    if (exists) {
      throw new ConflictException('Mã kho/cửa hàng đã tồn tại');
    }

    await this.validateWarehouseAssignment(dto.type, dto.warehouseId);

    const location = this.locationRepository.create(dto);
    return this.locationRepository.save(location);
  }

  async update(id: number, dto: UpdateLocationDto) {
    const location = await this.findOne(id);

    if (dto.code && dto.code !== location.code) {
      const exists = await this.locationRepository.findOne({
        where: { code: dto.code },
      });
      if (exists) {
        throw new ConflictException('Mã kho/cửa hàng đã tồn tại');
      }
    }

    // Loại và kho phục vụ có thể được sửa riêng lẻ — validate trên giá trị
    // hiệu dụng (dto ghi đè entity) để không bỏ sót trường hợp đổi loại.
    const effectiveType = dto.type ?? location.type;
    const effectiveWarehouseId =
      dto.warehouseId !== undefined ? dto.warehouseId : location.warehouseId;
    await this.validateWarehouseAssignment(effectiveType, effectiveWarehouseId);

    Object.assign(location, dto);
    return this.locationRepository.save(location);
  }

  /**
   * Kiểm tra ràng buộc multi-warehouse của `warehouseId` theo loại địa điểm:
   * STORE có thể gắn kho phục vụ (tồn tại, đúng loại WAREHOUSE, đang hoạt
   * động); WAREHOUSE bắt buộc không được gắn kho (warehouseId = null).
   */
  private async validateWarehouseAssignment(
    type: LocationType,
    warehouseId?: number | null,
  ): Promise<void> {
    if (type === LocationType.WAREHOUSE) {
      if (warehouseId !== undefined && warehouseId !== null) {
        throw new BadRequestException(
          'Kho không được gán kho phục vụ cho chính nó',
        );
      }
      return;
    }

    if (warehouseId === undefined || warehouseId === null) {
      return;
    }

    const warehouse = await this.locationRepository.findOne({
      where: { id: warehouseId },
    });
    if (!warehouse) {
      throw new BadRequestException('Kho phục vụ không tồn tại');
    }
    if (warehouse.type !== LocationType.WAREHOUSE) {
      throw new BadRequestException('Kho phục vụ phải là một kho');
    }
    if (!warehouse.isActive) {
      throw new BadRequestException('Kho phục vụ không còn hoạt động');
    }
  }

  async remove(id: number) {
    const location = await this.findOne(id);
    location.isActive = false;
    await this.locationRepository.save(location);
    return { message: 'Đã ngừng hoạt động kho/cửa hàng' };
  }

  /**
   * Xác định địa điểm bị giới hạn theo tài khoản đang đăng nhập.
   * Trả về id cửa hàng khi là quản lý hoặc nhân viên cửa hàng; trả về undefined
   * cho quản trị viên và quản lý kho vì hai vai trò này được xem toàn bộ địa điểm.
   */
  private resolveScopedLocationId(user?: AuthUser): number | undefined {
    if (!user) {
      return undefined;
    }
    if (user.role === Role.STORE_MANAGER || user.role === Role.STORE_STAFF) {
      if (!user.locationId) {
        throw new ForbiddenException('Tài khoản chưa được gán cửa hàng');
      }
      return user.locationId;
    }
    return undefined;
  }
}
