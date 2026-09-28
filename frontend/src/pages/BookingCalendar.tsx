import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { Copyright } from "@/components/layout/Copyright";
import { BrandHeader } from "@/components/layout/BrandHeader";
import { createId, getContactSubmissions, STORAGE_KEYS, writeJson } from "@/lib/adminData";

const SERVICES: Record<string, string> = {
  "one-on-one-consultation-1": "ONE ON ONE CONSULTATION",
  "one-on-one-consultation": "ONE ON ONE CONSULTATION",
  "strategic-planning": "STRATEGIC PLANNING",
  "entrepreneurial-coaching": "ENTREPRENEURIAL COACHING",
  "financial-coaching": "FINANCIAL COACHING"
};

const TIME_SLOTS = [
  "10:00 am",
  "10:30 am",
  "11:00 am",
  "11:30 am",
  "12:00 pm",
  "12:30 pm",
  "1:00 pm",
  "1:30 pm",
  "2:00 pm",
  "2:30 pm",
  "3:00 pm",
  "3:30 pm",
  "4:00 pm",
  "4:30 pm",
  "5:00 pm"
] as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function nextBookableDate(date: Date): Date {
  const next = startOfDay(date);
  next.setDate(next.getDate() + 1);
  while (next.getDay() === 0 || next.getDay() === 6) next.setDate(next.getDate() + 1);
  return next;
}

function nextAvailableWeekday(date: Date): Date {
  const next = startOfDay(date);
  do {
    next.setDate(next.getDate() + 1);
  } while (next.getDay() === 0 || next.getDay() === 6);
  return next;
}

function formatLongDate(date: Date): string {
  return date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

function formatServiceTitle(slug?: string): string {
  return SERVICES[slug ?? ""] ?? SERVICES["entrepreneurial-coaching"];
}

function getCalendarCells(month: Date): (Date | null)[] {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const cells: (Date | null)[] = Array.from({ length: firstDay.getDay() }, () => null);

  for (let day = 1; day <= lastDay.getDate(); day += 1) {
    cells.push(new Date(month.getFullYear(), month.getMonth(), day));
  }

  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function BookingCalendar(): JSX.Element {
  const { serviceSlug } = useParams();
  const service = formatServiceTitle(serviceSlug);
  const today = useMemo(() => startOfDay(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(() => nextBookableDate(today));
  const [selectedTime, setSelectedTime] = useState<(typeof TIME_SLOTS)[number]>(TIME_SLOTS[0]);
  const [timezone, setTimezone] = useState("Eastern Daylight Time (EDT)");
  const [showServiceDetails, setShowServiceDetails] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
  );
  const [step, setStep] = useState<"select" | "details" | "confirmed">("select");
  const [form, setForm] = useState({ name: "", email: "", phone: "" });

  const calendarCells = useMemo(() => getCalendarCells(calendarMonth), [calendarMonth]);
  const hasAvailability = selectedDate.getDay() !== 0 && selectedDate.getDay() !== 6;
  const canViewPreviousMonth =
    calendarMonth.getFullYear() > today.getFullYear() ||
    (calendarMonth.getFullYear() === today.getFullYear() &&
      calendarMonth.getMonth() > today.getMonth());

  const moveMonth = (direction: -1 | 1): void => {
    setCalendarMonth(
      (current) => new Date(current.getFullYear(), current.getMonth() + direction, 1)
    );
  };

  const selectDate = (date: Date): void => {
    if (date < today) return;
    setSelectedDate(date);
  };

  const goToNextAvailability = (): void => {
    const next = nextAvailableWeekday(selectedDate);
    setSelectedDate(next);
    setCalendarMonth(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  const submitBooking = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const dateLabel = formatLongDate(selectedDate);
    const submissions = getContactSubmissions();

    writeJson(STORAGE_KEYS.contacts, [
      {
        id: createId("booking"),
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        subject: `Booking request — ${service}`,
        message: `${service} requested for ${dateLabel} at ${selectedTime} (${timezone}).`,
        submittedAt: new Date().toISOString(),
        read: false
      },
      ...submissions
    ]);

    setStep("confirmed");
  };

  return (
    <>
      <BrandHeader />
      <main className="min-h-screen bg-[#f6f3eb] text-[#1b244f]">
        <div className="mx-auto w-full max-w-[980px] px-5 pb-20 pt-8 sm:px-8 lg:px-0 lg:pb-28 lg:pt-10">
          <Link
            className="inline-flex min-h-11 items-center gap-2 [font-family:'Poppins',sans-serif] text-[13px] font-medium uppercase tracking-[0.12em] text-[#1b244f] transition hover:text-[#9b7f12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a51a] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f6f3eb]"
            to="/book-online"
          >
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            Back
          </Link>

          {step === "confirmed" ? (
            <section className="mx-auto mt-10 max-w-[720px] border border-[#d8d2c5] border-t-[8px] border-t-[#e6c214] bg-white px-6 py-12 text-center sm:px-12 sm:py-16 lg:mt-16">
              <h1 className="[font-family:'Trirong',Georgia,serif] text-[38px] font-bold leading-[1.05] text-[#1b244f] sm:text-[48px]">
                You&apos;re booked!
              </h1>
              <p className="mx-auto mt-6 max-w-[570px] [font-family:'Poppins',sans-serif] text-[17px] leading-[1.75] text-[#414141] sm:text-[19px]">
                Your {service.toLowerCase()} request for {formatLongDate(selectedDate)} at{" "}
                {selectedTime} ({timezone}) has been sent to Vision Buildaz.
              </p>
              <button
                className="mt-9 min-h-[52px] min-w-[240px] rounded-[8px] bg-[#ffd45a] px-7 [font-family:Georgia,serif] text-[14px] italic text-[#353131] transition hover:bg-[#ffe18c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-4"
                onClick={() => setStep("select")}
                type="button"
              >
                Book another session
              </button>
            </section>
          ) : (
            <>
              <header className="mt-8 border-l-[8px] border-[#e6c214] bg-[#1b244f] px-6 py-9 text-white sm:px-10 sm:py-11 lg:mt-12 lg:px-14">
                <h1 className="[font-family:'Trirong',Georgia,serif] text-[34px] font-bold leading-[1.08] sm:text-[44px] lg:text-[50px]">
                  {step === "select" ? "Schedule your service" : "Your details"}
                </h1>
                <p className="mt-4 max-w-[720px] [font-family:'Poppins',sans-serif] text-[15px] leading-[1.7] text-white/85 sm:text-[17px]">
                  {step === "select"
                    ? "Check out our availability and book the date and time that works for you"
                    : "Tell us where to send your booking confirmation."}
                </p>
              </header>

              {step === "select" ? (
                <div className="mt-8 grid grid-cols-1 gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-7">
                  <section className="border border-[#d8d2c5] bg-white p-4 sm:p-8 lg:p-10">
                    <div className="flex flex-col justify-between gap-4 border-b border-[#d8c779] pb-5 sm:flex-row sm:items-end">
                      <h2 className="[font-family:'Trirong',Georgia,serif] text-[25px] font-bold leading-tight text-[#1b244f] sm:text-[29px]">
                        Select a Date and Time
                      </h2>
                      <label className="flex flex-col items-start gap-2 [font-family:'Poppins',sans-serif] text-[12px] font-medium uppercase tracking-[0.08em] text-[#706b5d] sm:flex-row sm:items-center">
                        Time zone:
                        <span className="relative inline-flex w-full items-center sm:w-auto">
                          <select
                            aria-label="Time zone"
                            className="w-full appearance-none border-b border-[#1b244f]/35 bg-transparent py-1 pl-1 pr-6 [font-family:'Poppins',sans-serif] text-[12px] font-normal normal-case tracking-normal text-[#1b244f] outline-none transition focus:border-[#c5a51a] sm:w-auto"
                            onChange={(event) => setTimezone(event.target.value)}
                            value={timezone}
                          >
                            <option value="Eastern Daylight Time (EDT)">
                              Eastern Daylight Time (EDT)
                            </option>
                            <option value="Armenia Standard Time (GMT+4)">
                              Armenia Standard Time (GMT+4)
                            </option>
                          </select>
                          <ChevronDown
                            aria-hidden="true"
                            className="pointer-events-none -ml-5 h-4 w-4 text-[#a4890b]"
                          />
                        </span>
                      </label>
                    </div>

                    <div className="mt-8 grid grid-cols-1 gap-10 xl:grid-cols-[330px_minmax(0,1fr)] xl:gap-12">
                      <div>
                        <div className="flex items-center justify-between [font-family:'Poppins',sans-serif] text-[16px] font-medium text-[#1b244f]">
                          <button
                            aria-label="Previous month"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#d8d2c5] text-[#1b244f] transition hover:border-[#c5a51a] hover:bg-[#f8efc9] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#d8d2c5] disabled:hover:bg-transparent"
                            disabled={!canViewPreviousMonth}
                            onClick={() => moveMonth(-1)}
                            type="button"
                          >
                            <ChevronLeft className="h-5 w-5" />
                          </button>
                          <span>
                            {calendarMonth.toLocaleDateString("en-US", {
                              month: "long",
                              year: "numeric"
                            })}
                          </span>
                          <button
                            aria-label="Next month"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#d8d2c5] text-[#1b244f] transition hover:border-[#c5a51a] hover:bg-[#f8efc9]"
                            onClick={() => moveMonth(1)}
                            type="button"
                          >
                            <ChevronRight className="h-5 w-5" />
                          </button>
                        </div>

                        <div className="mt-6 grid grid-cols-7 gap-y-2 text-center [font-family:'Poppins',sans-serif]">
                          {WEEKDAYS.map((weekday) => (
                            <span
                              className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#9b7f12]"
                              key={weekday}
                            >
                              {weekday}
                            </span>
                          ))}
                          {calendarCells.map((date, index) => {
                            if (!date) return <span key={`empty-${index}`} />;
                            const isSelected = date.getTime() === selectedDate.getTime();
                            const isPast = date < today;
                            const isToday = date.getTime() === today.getTime();

                            return (
                              <button
                                className={`mx-auto flex h-9 w-[34px] items-center justify-center rounded-[6px] border [font-family:'Poppins',sans-serif] text-[14px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a51a] focus-visible:ring-offset-2 sm:h-[42px] sm:w-[42px] ${
                                  isSelected
                                    ? "border-[#e6c214] bg-[#e6c214] font-semibold text-[#1b244f]"
                                    : isPast
                                      ? "cursor-not-allowed border-transparent text-[#c4c0b6]"
                                      : isToday
                                        ? "border-[#c5a51a] text-[#1b244f] hover:bg-[#f8efc9]"
                                        : "border-transparent text-[#414141] hover:border-[#d8c779] hover:bg-[#fbf6df]"
                                }`}
                                disabled={isPast}
                                key={date.toISOString()}
                                onClick={() => selectDate(date)}
                                type="button"
                              >
                                {date.getDate()}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="border-t border-[#e7e2d7] pt-7 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
                        <p className="mb-6 [font-family:'Poppins',sans-serif] text-[14px] font-medium leading-[1.5] text-[#414141]">
                          Availability for {formatLongDate(selectedDate)}
                        </p>
                        {hasAvailability ? (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                            {TIME_SLOTS.map((time) => (
                              <button
                                className={`min-h-[46px] rounded-[8px] border px-3 [font-family:'Poppins',sans-serif] text-[14px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c5a51a] focus-visible:ring-offset-2 ${
                                  time === selectedTime
                                    ? "border-[#ffd45a] bg-[#ffd45a] text-[#353131]"
                                    : "border-[#b9b3a6] bg-white text-[#1b244f] hover:border-[#c5a51a] hover:bg-[#fbf6df]"
                                }`}
                                key={time}
                                onClick={() => setSelectedTime(time)}
                                type="button"
                              >
                                {time}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-5">
                            <p className="[font-family:'Poppins',sans-serif] text-[15px] text-[#414141]">
                              No availability
                            </p>
                            <button
                              className="min-h-[48px] w-full rounded-[8px] bg-[#ffd45a] px-5 [font-family:Georgia,serif] text-[14px] italic text-[#353131] transition hover:bg-[#ffe18c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2"
                              onClick={goToNextAvailability}
                              type="button"
                            >
                              Check Next Availability
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>

                  <aside className="border-t-[8px] border-[#e6c214] bg-[#1b244f] p-6 text-white sm:p-8 lg:sticky lg:top-6">
                    <h2 className="border-b border-white/25 pb-5 [font-family:'Trirong',Georgia,serif] text-[27px] font-bold leading-tight">
                      Service Details
                    </h2>
                    <div className="mt-6 [font-family:'Poppins',sans-serif] text-[14px] leading-[1.75] text-white/65">
                      <p className="font-medium uppercase tracking-[0.06em] text-white">
                        {service}
                      </p>
                      {showServiceDetails ? (
                        <p className="mt-3 text-[#f1dda7]">PRICES VARIES</p>
                      ) : null}
                    </div>
                    <button
                      className="mt-4 inline-flex min-h-11 items-center gap-2 [font-family:'Poppins',sans-serif] text-[13px] text-[#f1dda7] transition hover:text-[#ffd45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c214] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f]"
                      onClick={() => setShowServiceDetails((current) => !current)}
                      type="button"
                    >
                      {showServiceDetails ? "Less details" : "More details"}
                      {showServiceDetails ? (
                        <ChevronUp aria-hidden="true" className="h-4 w-4" />
                      ) : (
                        <ChevronDown aria-hidden="true" className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      className="mt-10 min-h-[50px] w-full rounded-[8px] bg-[#ffd45a] px-5 [font-family:Georgia,serif] text-[15px] italic text-[#353131] transition hover:bg-[#ffe18c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/50"
                      disabled={!hasAvailability}
                      onClick={() => setStep("details")}
                      type="button"
                    >
                      Next
                    </button>
                  </aside>
                </div>
              ) : (
                <form
                  className="mx-auto mt-8 max-w-[700px] border border-[#d8d2c5] border-t-[8px] border-t-[#e6c214] bg-white p-6 sm:p-10 lg:mt-10 lg:p-12"
                  onSubmit={submitBooking}
                >
                  <div className="grid gap-6 [font-family:'Poppins',sans-serif]">
                    <label className="grid gap-2 text-[13px] font-medium uppercase tracking-[0.08em] text-[#1b244f]">
                      Full name
                      <input
                        className="h-[54px] rounded-[12px] border border-transparent bg-[#e6c214] px-4 [font-family:'Poppins',sans-serif] text-[16px] font-normal normal-case tracking-normal text-[#1b244f] outline-none transition hover:bg-[#ffe18c] focus:bg-[#e5ebfa] focus:ring-2 focus:ring-[#1b244f]/20"
                        onChange={(event) =>
                          setForm((current) => ({ ...current, name: event.target.value }))
                        }
                        required
                        value={form.name}
                      />
                    </label>
                    <label className="grid gap-2 text-[13px] font-medium uppercase tracking-[0.08em] text-[#1b244f]">
                      Email address
                      <input
                        className="h-[54px] rounded-[12px] border border-transparent bg-[#e6c214] px-4 [font-family:'Poppins',sans-serif] text-[16px] font-normal normal-case tracking-normal text-[#1b244f] outline-none transition hover:bg-[#ffe18c] focus:bg-[#e5ebfa] focus:ring-2 focus:ring-[#1b244f]/20"
                        onChange={(event) =>
                          setForm((current) => ({ ...current, email: event.target.value }))
                        }
                        required
                        type="email"
                        value={form.email}
                      />
                    </label>
                    <label className="grid gap-2 text-[13px] font-medium uppercase tracking-[0.08em] text-[#1b244f]">
                      Phone number
                      <input
                        className="h-[54px] rounded-[12px] border border-transparent bg-[#e6c214] px-4 [font-family:'Poppins',sans-serif] text-[16px] font-normal normal-case tracking-normal text-[#1b244f] outline-none transition hover:bg-[#ffe18c] focus:bg-[#e5ebfa] focus:ring-2 focus:ring-[#1b244f]/20"
                        onChange={(event) =>
                          setForm((current) => ({ ...current, phone: event.target.value }))
                        }
                        required
                        type="tel"
                        value={form.phone}
                      />
                    </label>
                  </div>
                  <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                    <button
                      className="min-h-[52px] flex-1 rounded-[8px] border border-[#1b244f] px-6 [font-family:'Poppins',sans-serif] text-[14px] font-medium uppercase tracking-[0.08em] text-[#1b244f] transition hover:bg-[#1b244f] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2"
                      onClick={() => setStep("select")}
                      type="button"
                    >
                      Back
                    </button>
                    <button
                      className="min-h-[52px] flex-[1.35] rounded-[8px] bg-[#ffd45a] px-6 [font-family:Georgia,serif] text-[15px] italic text-[#353131] transition hover:bg-[#ffe18c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2"
                      type="submit"
                    >
                      Confirm booking
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </main>
      <Copyright />
    </>
  );
}
