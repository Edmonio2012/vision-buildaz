import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { AdminSiteController, PublicSiteController } from "./cms.controller";
import { CmsService } from "./cms.service";

@Module({
  controllers: [PublicSiteController, AdminSiteController],
  imports: [AuthModule],
  providers: [CmsService]
})
export class CmsModule {}
