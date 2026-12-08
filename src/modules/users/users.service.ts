/**
 * Nghiệp vụ tài khoản: băm mật khẩu bằng bcrypt, chặn trùng username, gán cửa
 * hàng đúng loại theo vai trò và ẩn các trường nhạy cảm khi trả về client.
 */

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { LocationType } from '../../common/enums/location-type.enum';
import { Role } from '../../common/enums/role.enum';
import { Location } from '../../entities/location.entity';
import { User } from '../../entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Location)
    private readonly locationRepository: Repository<Location>,
  ) {}

  async findByUsername(username: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { username },
      relations: { location: true },
    });
  }

  async findById(id: number): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id },
      relations: { location: true },
    });
  }

  async findPublicById(id: number) {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    return this.toPublicUser(user);
  }

  async findAll(query: QueryUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const qb = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.location', 'location')
      .orderBy('user.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.search) {
      qb.andWhere('(user.username LIKE :search OR user.fullName LIKE :search)', {
        search: `%${query.search}%`,
      });
    }
    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }
    if (query.locationId) {
      qb.andWhere('user.locationId = :locationId', {
        locationId: query.locationId,
      });
    }

    const [items, total] = await qb.getManyAndCount();

    return {
      items: items.map((user) => this.toPublicUser(user)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Tạo tài khoản, mã hóa mật khẩu và gán địa điểm theo vai trò.
   * ADMIN không gán địa điểm; STORE_MANAGER và STORE_STAFF bắt buộc gán một cửa
   * hàng đúng loại; WAREHOUSE_MANAGER bắt buộc gán một kho đúng loại
   * (multi-warehouse — xem resolveLocation).
   */
  async create(dto: CreateUserDto) {
    const exists = await this.userRepository.findOne({
      where: { username: dto.username },
    });
    if (exists) {
      throw new ConflictException('Tên đăng nhập đã tồn tại');
    }

    const locationId = await this.resolveLocation(dto.role, dto.locationId);
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = this.userRepository.create({
      username: dto.username,
      passwordHash,
      fullName: dto.fullName,
      role: dto.role,
      locationId,
      isActive: dto.isActive ?? true,
    });

    await this.userRepository.save(user);
    return this.findPublicById(user.id);
  }

  async update(id: number, dto: UpdateUserDto) {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    const role = dto.role ?? user.role;
    const rawLocationId =
      dto.locationId !== undefined ? dto.locationId : user.locationId;
    const locationId = await this.resolveLocation(role, rawLocationId ?? undefined);

    const updateData: Partial<User> = {
      fullName: dto.fullName ?? user.fullName,
      role,
      isActive: dto.isActive ?? user.isActive,
      locationId,
    };

    if (dto.password) {
      updateData.passwordHash = await bcrypt.hash(dto.password, 10);
      updateData.refreshTokenHash = null;
    }

    await this.userRepository.update(id, updateData);
    return this.findPublicById(id);
  }

  async remove(id: number, currentUserId: number) {
    if (id === currentUserId) {
      throw new BadRequestException('Không thể xoá tài khoản đang đăng nhập');
    }

    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    await this.userRepository.remove(user);
    return { message: 'Đã xoá người dùng' };
  }

  async setRefreshTokenHash(id: number, refreshTokenHash: string | null) {
    await this.userRepository.update(id, { refreshTokenHash });
  }

  toPublicUser(user: User) {
    const { passwordHash, refreshTokenHash, ...rest } = user;
    return rest;
  }

  private async resolveLocation(
    role: Role,
    locationId?: number,
  ): Promise<number | null> {
    if (role === Role.ADMIN) {
      return null;
    }

    if (role === Role.STORE_MANAGER || role === Role.STORE_STAFF) {
      if (!locationId) {
        throw new BadRequestException(
          role === Role.STORE_STAFF
            ? 'Nhân viên cửa hàng phải được gán vào một cửa hàng'
            : 'Quản lý cửa hàng phải được gán vào một cửa hàng',
        );
      }
      const location = await this.locationRepository.findOne({
        where: { id: locationId },
      });
      if (!location || location.type !== LocationType.STORE) {
        throw new BadRequestException('Cửa hàng được gán không hợp lệ');
      }
      if (!location.isActive) {
        throw new BadRequestException('Cửa hàng được gán đã ngừng hoạt động');
      }
      return locationId;
    }

    if (role === Role.WAREHOUSE_MANAGER) {
      // Multi-warehouse: QL kho bắt buộc phải gắn với đúng một kho
      // (locationId là nguồn quyết định phạm vi kho của tài khoản này).
      if (!locationId) {
        throw new BadRequestException('Quản lý kho phải được gán kho');
      }
      const location = await this.locationRepository.findOne({
        where: { id: locationId },
      });
      if (!location || location.type !== LocationType.WAREHOUSE) {
        throw new BadRequestException('Kho được gán không hợp lệ');
      }
      if (!location.isActive) {
        throw new BadRequestException('Kho được gán đã ngừng hoạt động');
      }
      return locationId;
    }

    return null;
  }
}
