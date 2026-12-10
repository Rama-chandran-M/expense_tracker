import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from './entities/category.entity';
import { Subcategory } from './entities/subcategory.entity';
import { Expense } from '../expenses/entities/expense.entity';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Subcategory, Expense])],
  controllers: [CategoriesController],
  providers: [CategoriesService, JwtAuthGuard],
  exports: [CategoriesService],
})
export class CategoriesModule {}
