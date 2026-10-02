import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, Equals, IsArray, IsBoolean, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { AdminUserParam } from '../auth/admin-user.decorator';
import { SupabaseAdminGuard } from '../auth/supabase-admin.guard';
import type { AdminUser } from '../common/types/admin-user.type';
import { AiService } from './ai.service';

export class AiElementDto {
  @IsString() @MaxLength(32) id!: string;
  @IsString() @MaxLength(20) tag!: string;
  @IsString() @MaxLength(3000) text!: string;
  @IsString() @MaxLength(2000) appearance!: string;
  @IsBoolean() textEditable!: boolean;
}
export class SuggestDto {
  @IsString() @MinLength(3) @MaxLength(2000) prompt!: string;
  @IsString() @MaxLength(300) page!: string;
  @Equals(true) consentToSendToGemini!: boolean;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(40)
  @ValidateNested({ each: true }) @Type(() => AiElementDto) elements!: AiElementDto[];
}
@Controller('admin/ai')
@UseGuards(SupabaseAdminGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}
  @Get('status') status() { return this.ai.status(); }
  @Post('suggest') suggest(@Body() body: SuggestDto, @AdminUserParam() admin: AdminUser) {
    return this.ai.suggest(body, admin.id);
  }
}
