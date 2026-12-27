import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class SignInDto {
  @IsString()
  @IsNotEmpty({ message: 'Username is required' })
  @MaxLength(40)
  username: string;

  @IsString()
  @Matches(/^\d{4}$/, { message: 'PIN must be exactly 4 digits' })
  pin: string;
}
