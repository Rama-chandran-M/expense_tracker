import { Allow, IsEmail, IsObject, IsOptional, IsString } from 'class-validator';

export class PasskeyLoginOptionsDto {
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class PasskeyVerifyDto {
  @IsString()
  challengeId: string;

  @IsObject()
  @Allow()
  response: Record<string, unknown>;
}
