import { Type } from "class-transformer";
import { IsInt, IsObject, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class SaveDocumentDto {
  @IsObject()
  draft!: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2_147_483_647)
  expectedVersion?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  title?: string;
}
