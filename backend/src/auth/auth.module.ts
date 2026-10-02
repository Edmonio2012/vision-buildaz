import { Module } from "@nestjs/common";

import { SupabaseAdminGuard } from "./supabase-admin.guard";

@Module({
  exports: [SupabaseAdminGuard],
  providers: [SupabaseAdminGuard]
})
export class AuthModule {}
