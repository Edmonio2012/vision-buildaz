import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";

import { SupabaseService } from "../supabase/supabase.service";

@Controller("health")
export class HealthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  getHealth() {
    return {
      service: "vision-buildaz-api",
      status: "ok",
      timestamp: new Date().toISOString()
    };
  }

  @Get("ready")
  async getReadiness() {
    // This lightweight query verifies both Supabase credentials and the
    // initial schema without exposing any application data.
    const { error } = await this.supabase.client.from("profiles").select("id").limit(1);
    if (error) throw new ServiceUnavailableException("The database is not ready.");

    return {
      database: "connected",
      service: "vision-buildaz-api",
      status: "ready",
      timestamp: new Date().toISOString()
    };
  }
}
