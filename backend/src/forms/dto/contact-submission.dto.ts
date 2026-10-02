import { IsEmail, IsObject, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class ContactSubmissionDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  message?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subject?: string;
}
