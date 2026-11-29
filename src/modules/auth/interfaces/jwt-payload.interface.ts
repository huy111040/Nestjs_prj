/**
 * Khuôn dữ liệu được mã hoá trong JWT: id người dùng (sub), username, vai trò và
 * cửa hàng được gán (nếu có).
 */

import { Role } from '../../../common/enums/role.enum';

export interface JwtPayload {
  sub: number;
  username: string;
  role: Role;
  locationId?: number | null;
}
