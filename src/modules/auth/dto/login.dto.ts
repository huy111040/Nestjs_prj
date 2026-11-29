/**
 * DTO đăng nhập: username và password đều bắt buộc, phải là chuỗi.
 */

import { IsNotEmpty, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  username: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
