import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Expense } from './entities/expense.entity';
import { Category } from '../categories/entities/category.entity';
import { Subcategory } from '../categories/entities/subcategory.entity';
import { ExpensesService } from './expenses.service';
import { ExpensesController } from './expenses.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Expense, Category, Subcategory])],
  controllers: [ExpensesController],
  providers: [ExpensesService, JwtAuthGuard],
})
export class ExpensesModule {}
