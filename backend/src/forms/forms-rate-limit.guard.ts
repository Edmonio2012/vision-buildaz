import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";

import type { Request } from "express";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 8;

interface RateLimitEntry {
  count: number;
  expiresAt: number;
}

@Injectable()
export class FormsRateLimitGuard implements CanActivate {
  private readonly entries = new Map<string, RateLimitEntry>();

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.ip || "unknown";
    const now = Date.now();
    const current = this.entries.get(key);

    if (!current || current.expiresAt <= now) {
      this.entries.set(key, { count: 1, expiresAt: now + WINDOW_MS });
      return true;
    }

    if (current.count >= MAX_REQUESTS) {
      throw new HttpException("Too many form submissions. Please try again later.", HttpStatus.TOO_MANY_REQUESTS);
    }

    current.count += 1;
    return true;
  }
}
