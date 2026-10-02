import { createParamDecorator, type ExecutionContext } from "@nestjs/common";

import type { RequestWithAdmin } from "../common/express/request-with-admin.interface";
import type { AdminUser } from "../common/types/admin-user.type";

export const AdminUserParam = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AdminUser => {
    const request = context.switchToHttp().getRequest<RequestWithAdmin>();
    if (!request.admin) throw new Error("Administrator identity is missing from the request.");
    return request.admin;
  }
);
