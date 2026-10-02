import type { Request } from "express";

import type { AdminUser } from "../types/admin-user.type";

export interface RequestWithAdmin extends Request {
  admin?: AdminUser;
}
