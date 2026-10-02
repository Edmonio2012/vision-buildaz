import { Injectable } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { AppConfigService } from "../config/app-config.service";

@Injectable()
export class SupabaseService {
  readonly client: SupabaseClient;

  constructor(config: AppConfigService) {
    this.client = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }
}
