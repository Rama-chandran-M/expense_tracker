import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Income, IncomeSchema } from './schemas/income.schema';
import {
  IncomeSource,
  IncomeSourceSchema,
} from './schemas/income-source.schema';
import { IncomeSourcesService } from './income-sources.service';
import { IncomeSourcesController } from './income-sources.controller';
import { IncomesService } from './incomes.service';
import { IncomesController } from './incomes.controller';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Income.name, schema: IncomeSchema },
      { name: IncomeSource.name, schema: IncomeSourceSchema },
    ]),
  ],
  controllers: [IncomeSourcesController, IncomesController],
  providers: [IncomeSourcesService, IncomesService, JwtAuthGuard],
})
export class IncomesModule {}
