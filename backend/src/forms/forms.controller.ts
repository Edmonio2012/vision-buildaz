import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from "@nestjs/common";

import { BookingRequestDto } from "./dto/booking-request.dto";
import { ContactSubmissionDto } from "./dto/contact-submission.dto";
import { FormsRateLimitGuard } from "./forms-rate-limit.guard";
import { FormsService } from "./forms.service";

@UseGuards(FormsRateLimitGuard)
@Controller("forms")
export class FormsController {
  constructor(private readonly forms: FormsService) {}

  @Post("contact")
  @HttpCode(HttpStatus.CREATED)
  submitContact(@Body() body: ContactSubmissionDto) {
    return this.forms.submitContact(body);
  }

  @Post("booking")
  @HttpCode(HttpStatus.CREATED)
  submitBooking(@Body() body: BookingRequestDto) {
    return this.forms.submitBooking(body);
  }
}
