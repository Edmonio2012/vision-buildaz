import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";

export class RestoreRevisionDto {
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
}
