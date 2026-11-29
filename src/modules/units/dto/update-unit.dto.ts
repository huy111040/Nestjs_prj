/**
 * DTO cập nhật đơn vị tính: kế thừa DTO tạo với trường tuỳ chọn.
 */

import { PartialType } from '@nestjs/mapped-types';
import { CreateUnitDto } from './create-unit.dto';

export class UpdateUnitDto extends PartialType(CreateUnitDto) {}
