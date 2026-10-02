import { Injectable } from "@nestjs/common";

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function parsePort(value: string | undefined): number {
  const port = Number.parseInt(value ?? "10000", 10);
  return Number.isInteger(port) && port > 0 ? port : 10000;
}

function parsePublicApiOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("PUBLIC_API_ORIGIN must be a full URL, such as https://api.example.com.");
  }

  if (url.pathname !== "/" || url.search || url.hash) {
    throw new Error("PUBLIC_API_ORIGIN must be the API origin only, without a path, query, or hash.");
  }

  return url.origin;
}

@Injectable()
export class AppConfigService {
  readonly corsOrigins: string[];
  readonly nodeEnv: string;
  readonly port: number;
  readonly publicApiOrigin: string;
  readonly supabaseServiceRoleKey: string;
  readonly supabaseUrl: string;

  constructor() {
    this.corsOrigins = (process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN ?? "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean);
    this.nodeEnv = process.env.NODE_ENV ?? "development";
    this.port = parsePort(process.env.PORT);
    this.publicApiOrigin = parsePublicApiOrigin(
      process.env.PUBLIC_API_ORIGIN ?? process.env.RENDER_EXTERNAL_URL ?? `http://localhost:${this.port}`
    );
    this.supabaseUrl = required("SUPABASE_URL", process.env.SUPABASE_URL);
    this.supabaseServiceRoleKey = required(
      "SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)",
      process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY
    );
  }
}
