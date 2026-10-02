import { Module } from "@nestjs/common";
import { AiModule } from "./ai/ai.module";

import { AssetsModule } from "./assets/assets.module";
import { AuthModule } from "./auth/auth.module";
import { CmsModule } from "./cms/cms.module";
import { ConfigModule } from "./config/config.module";
import { FormsModule } from "./forms/forms.module";
import { HealthModule } from "./health/health.module";
import { SupabaseModule } from "./supabase/supabase.module";

@Module({
  imports: [ConfigModule, SupabaseModule, AuthModule, AssetsModule, CmsModule, FormsModule, HealthModule, AiModule]
})
export class AppModule {}
