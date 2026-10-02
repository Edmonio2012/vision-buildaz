import { Global, Module } from "@nestjs/common";

import { AppConfigService } from "./app-config.service";

@Global()
@Module({
  exports: [AppConfigService],
  providers: [AppConfigService]
})
export class ConfigModule {}
