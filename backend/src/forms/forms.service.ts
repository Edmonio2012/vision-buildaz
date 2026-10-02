import { Injectable, InternalServerErrorException } from "@nestjs/common";

import { SupabaseService } from "../supabase/supabase.service";
import type { BookingRequestDto } from "./dto/booking-request.dto";
import type { ContactSubmissionDto } from "./dto/contact-submission.dto";

function trimOrNull(value: string | undefined): string | null {
  return value?.trim() || null;
}

@Injectable()
export class FormsService {
  constructor(private readonly supabase: SupabaseService) {}

  async submitContact(input: ContactSubmissionDto) {
    const { data, error } = await this.supabase.client
      .from("leads")
      .insert({
        email: input.email.trim().toLowerCase(),
        message: trimOrNull(input.message),
        metadata: input.metadata ?? {},
        name: input.name.trim(),
        phone: trimOrNull(input.phone),
        subject: trimOrNull(input.subject)
      })
      .select("id, created_at")
      .single();

    if (error || !data) throw new InternalServerErrorException("We could not save your message. Please try again.");
    return { submission: data };
  }

  async submitBooking(input: BookingRequestDto) {
    const { data, error } = await this.supabase.client
      .from("booking_requests")
      .insert({
        email: input.email.trim().toLowerCase(),
        message: trimOrNull(input.message),
        metadata: input.metadata ?? {},
        name: input.name.trim(),
        phone: trimOrNull(input.phone),
        scheduled_for: input.scheduledFor ?? null,
        service_slug: trimOrNull(input.serviceSlug)
      })
      .select("id, created_at")
      .single();

    if (error || !data) throw new InternalServerErrorException("We could not save your booking request. Please try again.");
    return { booking: data };
  }
}
