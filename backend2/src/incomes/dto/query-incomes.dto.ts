import { IsIn, IsMongoId, IsOptional, IsString, Matches } from 'class-validator';
import type { IncomeFrequency } from '../schemas/income.schema';

export class QueryIncomesDto {
  @IsOptional()
  @IsIn(['week', 'month', 'year', 'all'])
  period?: 'week' | 'month' | 'year' | 'all';

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be formatted as YYYY-MM-DD',
  })
  date?: string;

  @IsOptional()
  @IsMongoId()
  sourceId?: string;

  @IsOptional()
  @IsIn(['one-time', 'weekly', 'monthly', 'yearly'])
  frequency?: IncomeFrequency;

  @IsOptional()
  @IsString()
  search?: string;
}
