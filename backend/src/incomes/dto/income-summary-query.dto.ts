import { IsIn, IsMongoId, IsOptional, IsString, Matches } from 'class-validator';
import type { ExpensePeriod } from '../../common/date-range.util';

export class IncomeSummaryQueryDto {
  @IsOptional()
  @IsIn(['week', 'month', 'year'])
  period?: ExpensePeriod;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be formatted as YYYY-MM-DD',
  })
  date?: string;

  @IsOptional()
  @IsMongoId()
  sourceId?: string;
}
