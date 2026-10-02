import { IsOptional, IsString, MaxLength } from "class-validator";

export class UploadAssetDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  altText?: string;

  @IsString()
  @MaxLength(8_000_000)
  dataUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  filename?: string;
}
