import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException
} from "@nestjs/common";

import type { RequestWithAdmin } from "../common/express/request-with-admin.interface";
import { SupabaseService } from "../supabase/supabase.service";

@Injectable()
export class SupabaseAdminGuard implements CanActivate {
  constructor(private readonly supabase: SupabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithAdmin>();
    const authorization = request.header("authorization") ?? "";
    const match = authorization.match(/^Bearer\s+(.+)$/i);
    if (!match) throw new UnauthorizedException("A Supabase access token is required.");

    const { data: authData, error: authError } = await this.supabase.client.auth.getUser(match[1]);
    if (authError || !authData.user) throw new UnauthorizedException("Your session is invalid or expired.");

    const { data: profile, error: profileError } = await this.supabase.client
      .from("profiles")
      .select("id, email, role")
      .eq("id", authData.user.id)
      .maybeSingle();

    if (profileError) throw new InternalServerErrorException("Could not verify administrator access.");
    if (!profile || profile.role !== "admin") throw new ForbiddenException("Administrator access is required.");

    request.admin = {
      email: profile.email ?? authData.user.email ?? null,
      id: profile.id
    };

    return true;
  }
}
