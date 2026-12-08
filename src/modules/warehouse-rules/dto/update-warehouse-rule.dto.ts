/** DTO cập nhật quy tắc phục vụ (mọi trường đều tuỳ chọn). */

import { PartialType } from '@nestjs/mapped-types';
import { CreateWarehouseRuleDto } from './create-warehouse-rule.dto';

export class UpdateWarehouseRuleDto extends PartialType(CreateWarehouseRuleDto) {}
