import { IsIn, IsMongoId, IsOptional, IsString, Matches } from 'class-validator';

export class QueryExpensesDto {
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
  categoryId?: string;

  @IsOptional()
  @IsMongoId()
  subcategoryId?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
