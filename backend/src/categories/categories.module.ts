import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Category, CategorySchema } from './schemas/category.schema';
import { Subcategory, SubcategorySchema } from './schemas/subcategory.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Category.name, schema: CategorySchema },
      { name: Subcategory.name, schema: SubcategorySchema },
      { name: Expense.name, schema: ExpenseSchema },
    ]),
  ],
  controllers: [CategoriesController],
  providers: [CategoriesService, JwtAuthGuard],
  exports: [CategoriesService],
})
export class CategoriesModule {}
