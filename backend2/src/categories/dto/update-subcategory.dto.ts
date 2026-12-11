import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpdateSubcategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;
}
