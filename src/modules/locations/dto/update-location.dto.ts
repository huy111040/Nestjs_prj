/**
 * DTO cập nhật kho/cửa hàng: kế thừa toàn bộ trường của DTO tạo nhưng đều tuỳ chọn.
 */

import { PartialType } from '@nestjs/mapped-types';
import { CreateLocationDto } from './create-location.dto';

export class UpdateLocationDto extends PartialType(CreateLocationDto) {}
