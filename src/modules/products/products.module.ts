/**
 * Đăng ký ProductsService với repository Product, ProductUnit, Category, Unit.
 */

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../../entities/category.entity';
import { ProductUnit } from '../../entities/product-unit.entity';
import { Product } from '../../entities/product.entity';
import { Unit } from '../../entities/unit.entity';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductUnit, Category, Unit]),
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
