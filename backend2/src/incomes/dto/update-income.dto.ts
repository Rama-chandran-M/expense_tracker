import { Type } from 'class-transformer';
import {
  IsIn,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { IncomeFrequency } from '../schemas/income.schema';

export class UpdateIncomeDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount?: number;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'incomeDate must be formatted as YYYY-MM-DD',
  })
  incomeDate?: string;

  @IsOptional()
  @IsMongoId()
  sourceId?: string;

  @IsOptional()
  @IsIn(['one-time', 'weekly', 'monthly', 'yearly'])
  frequency?: IncomeFrequency;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
