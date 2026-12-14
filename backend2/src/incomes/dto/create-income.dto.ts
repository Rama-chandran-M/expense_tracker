import { Type } from 'class-transformer';
import {
  IsIn,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import type { IncomeFrequency } from '../schemas/income.schema';

export class CreateIncomeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'incomeDate must be formatted as YYYY-MM-DD',
  })
  incomeDate: string;

  @IsMongoId()
  sourceId: string;

  @IsOptional()
  @IsIn(['one-time', 'weekly', 'monthly', 'yearly'])
  frequency?: IncomeFrequency;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
