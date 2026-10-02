import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Redirect, UseGuards } from "@nestjs/common";

import { AdminUserParam } from "../auth/admin-user.decorator";
import { SupabaseAdminGuard } from "../auth/supabase-admin.guard";
import type { AdminUser } from "../common/types/admin-user.type";
import { UploadAssetDto } from "./dto/upload-asset.dto";
import { AssetsService } from "./assets.service";

@Controller("assets")
export class PublicAssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get(":assetId")
  @Redirect(undefined, HttpStatus.FOUND)
  async redirectToAsset(@Param("assetId") assetId: string) {
    return { url: await this.assets.getPublicAssetUrl(assetId) };
  }
}

@UseGuards(SupabaseAdminGuard)
@Controller("admin/assets")
export class AdminAssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  listAssets() {
    return this.assets.listAssets();
  }

  @Post()
  uploadAsset(@Body() body: UploadAssetDto, @AdminUserParam() admin: AdminUser) {
    return this.assets.uploadAsset(body, admin);
  }

  @Delete(":assetId")
  @HttpCode(HttpStatus.OK)
  deleteAsset(@Param("assetId") assetId: string) {
    return this.assets.deleteAsset(assetId);
  }
}
