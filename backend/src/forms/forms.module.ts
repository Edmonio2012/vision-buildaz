import { Module } from "@nestjs/common";

import { FormsController } from "./forms.controller";
import { FormsRateLimitGuard } from "./forms-rate-limit.guard";
import { FormsService } from "./forms.service";

@Module({
  controllers: [FormsController],
  providers: [FormsRateLimitGuard, FormsService]
})
export class FormsModule {}
