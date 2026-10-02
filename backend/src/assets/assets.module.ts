import { Module } from "@nestjs/common";

import { AuthModule } from "../auth/auth.module";
import { AdminAssetsController, PublicAssetsController } from "./assets.controller";
import { AssetsService } from "./assets.service";

@Module({
  controllers: [PublicAssetsController, AdminAssetsController],
  imports: [AuthModule],
  providers: [AssetsService]
})
export class AssetsModule {}
