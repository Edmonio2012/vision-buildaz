import { motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { FormEvent, useState } from "react";

import { createId, getContactSubmissions, STORAGE_KEYS, writeJson } from "@/lib/adminData";

interface ContactFormData {
  email: string;
  subject: string;
  message: string;
  inquiryType: string;
  acceptedTerms: boolean;
}

interface ContactFormErrors {
  email?: string;
  subject?: string;
  message?: string;
}

interface ContactSectionProps {
  variant?: "default" | "about" | "founder";
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initialForm: ContactFormData = {
  email: "",
  subject: "",
  message: "",
  inquiryType: "",
  acceptedTerms: false
};

export function ContactSection({ variant = "default" }: ContactSectionProps): JSX.Element {
  const [form, setForm] = useState<ContactFormData>(initialForm);
  const [errors, setErrors] = useState<ContactFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const isAbout = variant === "about";
  const isFounder = variant === "founder";
  const isReferenceVariant = isAbout || isFounder;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const validationErrors: ContactFormErrors = {};
    if (!form.email.trim()) validationErrors.email = "Please enter your email.";
    else if (!EMAIL_REGEX.test(form.email)) validationErrors.email = "Please enter a valid email.";
    if (!form.subject.trim()) validationErrors.subject = "Please enter a subject.";
    if (!form.message.trim()) validationErrors.message = "Please enter a message.";

    setErrors(validationErrors);

    if (Object.keys(validationErrors).length === 0) {
      const submissions = getContactSubmissions();

      writeJson(STORAGE_KEYS.contacts, [
        {
          id: createId("lead"),
          name: form.subject.trim() || "Website visitor",
          email: form.email.trim(),
          phone: "",
          message: form.message.trim(),
          subject: form.subject.trim(),
          submittedAt: new Date().toISOString(),
          read: false
        },
        ...submissions
      ]);
      setSubmitted(true);
      setForm(initialForm);
    } else {
      setSubmitted(false);
    }
  };

  const labelClass = isReferenceVariant
    ? "mb-2 block h-4 text-center [font-family:'Avenir_LT','Avenir_LT',Arial,sans-serif] text-[13px] font-bold uppercase leading-[13px] text-white"
    : "mb-1.5 block text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[10px] font-bold uppercase leading-none tracking-[0.01em] text-white";
  const fieldClass = isReferenceVariant
    ? "w-full rounded-[12px] border border-[#e6c214] bg-[#e6c214] px-4 text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[15px] text-black outline-none transition-colors placeholder:text-black/70 hover:bg-[#edca20] focus:border-[#ffd45a] focus:bg-[#ffd45a] focus:ring-2 focus:ring-white/80"
    : "w-full rounded-[9px] border border-[#e6c214] bg-[#e6c214] px-4 text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[16px] text-black outline-none transition-colors placeholder:text-black/55 hover:bg-[#edca20] focus:border-[#ffd45a] focus:bg-[#ffd45a] focus:ring-2 focus:ring-white/80";

  const formError = (message: string | undefined, id: string): JSX.Element | null =>
    message ? (
      <p
        className="mt-1.5 text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] text-[#ffd45a]"
        id={id}
      >
        {message}
      </p>
    ) : null;

  return (
    <motion.section
      className={
        isFounder
          ? "relative min-h-[741px] bg-[#1b244f] px-5 pt-5 text-white md:min-h-[1132px] md:px-8 md:pt-[25px]"
          : isAbout
            ? "relative min-h-[848px] bg-[#1b244f] px-5 pt-5 text-white md:min-h-[871px] md:px-8 md:pt-[25px]"
            : "bg-[#1b244f] px-5 pb-14 pt-14 text-white sm:px-8 md:pb-16 md:pt-[72px]"
      }
      initial={{ opacity: 0, y: 32 }}
      transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true, amount: 0.22 }}
      whileInView={{ opacity: 1, y: 0 }}
    >
      <motion.div
        className="mx-auto flex w-full max-w-[980px] flex-col items-center text-center"
        initial={{ opacity: 0 }}
        transition={{ duration: 0.55, delay: 0.08 }}
        viewport={{ once: true, amount: 0.25 }}
        whileInView={{ opacity: 1 }}
      >
        <h2
          className={
            isReferenceVariant
              ? "flex h-[40px] w-full items-center justify-center [font-family:'Trirong',serif] text-[23px] font-bold leading-normal text-white md:h-[87px] md:text-[50px]"
              : "[font-family:'Trirong',serif] text-[31px] font-bold leading-[1.08] tracking-[-0.02em] text-white sm:text-[42px] md:text-[50px]"
          }
        >
          {isFounder ? "CONTACT US" : isAbout ? "LET'S STAY IN TOUCH" : "Send a Message"}
        </h2>

        <p
          className={
            isFounder
              ? "mt-5 w-full max-w-[807px] px-3 [font-family:'Raleway_Local','Raleway Local',Arial,sans-serif] text-[19px] font-normal leading-[26.6px] text-white md:mt-[26px] md:min-h-[147px] md:px-8 md:text-[25px] md:leading-[35px]"
              : isAbout
                ? "mt-10 min-h-[310px] w-full max-w-[807px] [font-family:Arial,Helvetica,sans-serif] text-[20px] font-normal leading-[28px] text-white md:mt-6 md:min-h-[162px] md:text-[26px] md:leading-[36.4px]"
                : "mt-6 max-w-[680px] [font-family:'Avenir_LT',Arial,sans-serif] text-[16px] font-normal leading-[1.5] text-white sm:text-[18px] md:text-[20px]"
          }
        >
          {isFounder
            ? "Are you ready to take the next step toward achieving your goals? Interested in having WD Brown speak at your event? Contact the Vision Buildaz team today. We’re here to help. “You Ready? Let’s Grow!”®"
            : isAbout
              ? "Are you ready to take the next step toward achieving your goals? Contact Vision Buildaz today to schedule a consultation. Whether you’re interested in one-on-one coaching, workshops, or financial mentorship, we’re here to help. You Ready? Let’s Grow!®"
              : "Email · Subject · Message"}
        </p>

        <form
          className={
            isFounder
              ? "mt-5 flex w-full max-w-[472px] flex-col items-center md:mt-[-41px] md:min-h-[856px] md:pt-[49px]"
              : isAbout
                ? "mt-10 flex w-full max-w-[472px] flex-col items-center md:mt-[30px]"
                : "mt-7 flex w-full max-w-[410px] flex-col items-center"
          }
          noValidate
          onSubmit={handleSubmit}
        >
          <p
            className={
              isReferenceVariant
                ? "h-[24px] [font-family:'Avenir_LT',Arial,sans-serif] text-[17px] font-normal leading-[23.8px] text-white md:h-7 md:text-[20px] md:leading-7"
                : "[font-family:'Avenir_LT',Arial,sans-serif] text-[16px] font-normal leading-[1.25] text-white sm:text-[20px]"
            }
          >
            {isReferenceVariant ? "Please Complete Form Details" : "Please complete form details"}
          </p>

          {isFounder ? (
            <div className="mx-auto mt-5 flex w-[260px] flex-col md:mt-[28px] md:w-[410px]">
              <div>
                <label className={labelClass} htmlFor="contact-email">
                  EMAIL *
                </label>
                <input
                  aria-describedby={errors.email ? "contact-email-error" : undefined}
                  aria-invalid={Boolean(errors.email)}
                  className={`${fieldClass} h-[42px] md:h-[55px]`}
                  id="contact-email"
                  onChange={(event) => {
                    setForm((previous) => ({ ...previous, email: event.target.value }));
                    setErrors((previous) => ({ ...previous, email: undefined }));
                  }}
                  type="email"
                  value={form.email}
                />
                {formError(errors.email, "contact-email-error")}
              </div>

              <div className="mt-[10px] md:mt-[19px]">
                <label className={labelClass} htmlFor="contact-subject">
                  SUBJECT
                </label>
                <input
                  aria-describedby={errors.subject ? "contact-subject-error" : undefined}
                  aria-invalid={Boolean(errors.subject)}
                  className={`${fieldClass} h-[42px] md:h-[55px]`}
                  id="contact-subject"
                  onChange={(event) => {
                    setForm((previous) => ({ ...previous, subject: event.target.value }));
                    setErrors((previous) => ({ ...previous, subject: undefined }));
                  }}
                  type="text"
                  value={form.subject}
                />
                {formError(errors.subject, "contact-subject-error")}
              </div>

              <div className="mt-[10px] md:mt-[23px] md:-translate-x-[9px]">
                <label className={labelClass + " normal-case"} htmlFor="contact-inquiry-type">
                  Choose an option
                </label>
                <div className="relative">
                  <select
                    className={`${fieldClass} h-[42px] appearance-none px-10 text-left md:h-[55px] md:px-12`}
                    id="contact-inquiry-type"
                    onChange={(event) => {
                      setForm((previous) => ({ ...previous, inquiryType: event.target.value }));
                    }}
                    value={form.inquiryType}
                  >
                    <option value="">Choose an option</option>
                    <option>Speaking Inquiry</option>
                    <option>Coaching Session(s)</option>
                    <option>Book Tours</option>
                    <option>General Inquiry</option>
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-black"
                    strokeWidth={2}
                  />
                </div>
              </div>

              <div className="mt-[10px] md:mt-[30px] md:-translate-x-[9px]">
                <label className={labelClass} htmlFor="contact-message">
                  ADD MESSAGE
                </label>
                <textarea
                  aria-describedby={errors.message ? "contact-message-error" : undefined}
                  aria-invalid={Boolean(errors.message)}
                  className={`${fieldClass} h-[66px] resize-none py-3 md:h-[108px] md:py-4`}
                  id="contact-message"
                  onChange={(event) => {
                    setForm((previous) => ({ ...previous, message: event.target.value }));
                    setErrors((previous) => ({ ...previous, message: undefined }));
                  }}
                  placeholder="Enter text here"
                  value={form.message}
                />
                {formError(errors.message, "contact-message-error")}
              </div>

              <div className="mt-[10px] flex items-start gap-3 text-left md:mt-3 md:-translate-x-[9px]">
                <span className="relative mt-0.5 h-[18px] w-[18px] shrink-0">
                  <input
                    checked={form.acceptedTerms}
                    className="peer absolute inset-0 h-[18px] w-[18px] cursor-pointer appearance-none rounded-full bg-[#e6c214] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f]"
                    id="contact-terms"
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        acceptedTerms: event.target.checked
                      }))
                    }
                    type="checkbox"
                  />
                  <Check
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[3px] top-[3px] h-3 w-3 text-[#1b244f] opacity-0 transition-opacity peer-checked:opacity-100"
                    strokeWidth={3}
                  />
                </span>
                <label
                  className="[font-family:'Avenir_LT',Arial,sans-serif] text-[14px] leading-[18px] text-white md:text-[15px]"
                  htmlFor="contact-terms"
                >
                  I accept terms &amp; conditions
                </label>
              </div>
            </div>
          ) : (
            <div
              className={
                isAbout
                  ? "mx-auto mt-5 flex w-[calc(100%-20px)] max-w-[410px] flex-col gap-[10px] md:mt-[30px] md:gap-[19px]"
                  : "mt-6 flex w-full flex-col gap-4"
              }
            >
              <div>
                <label className={labelClass} htmlFor="contact-email">
                  EMAIL *
                </label>
                <input
                  className={`${fieldClass} ${isAbout ? "h-[42px] md:h-[55px]" : "h-[56px]"}`}
                  id="contact-email"
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, email: event.target.value }))
                  }
                  type="email"
                  value={form.email}
                />
                {formError(errors.email, "contact-email-error")}
              </div>

              <div>
                <label className={labelClass} htmlFor="contact-subject">
                  SUBJECT
                </label>
                <input
                  className={`${fieldClass} ${isAbout ? "h-[42px] md:h-[55px]" : "h-[56px]"}`}
                  id="contact-subject"
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, subject: event.target.value }))
                  }
                  type="text"
                  value={form.subject}
                />
                {formError(errors.subject, "contact-subject-error")}
              </div>

              <div>
                <label className={labelClass} htmlFor="contact-message">
                  ADD MESSAGE
                </label>
                <textarea
                  className={`${fieldClass} resize-none ${
                    isAbout ? "h-[66px] py-3 md:h-[108px] md:py-4" : "h-[110px] py-4"
                  }`}
                  id="contact-message"
                  onChange={(event) =>
                    setForm((previous) => ({ ...previous, message: event.target.value }))
                  }
                  placeholder={isAbout ? "Enter text here" : " "}
                  value={form.message}
                />
                {formError(errors.message, "contact-message-error")}
              </div>
            </div>
          )}

          <div
            className={
              isFounder
                ? "mt-5 flex flex-col items-center gap-4 md:mt-[80px]"
                : isAbout
                  ? "mt-[10px] flex flex-col items-center gap-4 md:mt-[-26px]"
                  : "flex flex-col items-center gap-4"
            }
          >
            <button
              className={
                isReferenceVariant
                  ? "inline-flex h-[42px] w-[120px] items-center justify-center rounded-[10px] bg-black [font-family:'Avenir_LT',Arial,sans-serif] text-[16px] font-bold uppercase leading-none text-white transition-colors hover:bg-[#222] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd45a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] md:h-[50px] md:w-[144px]"
                  : "mt-[-18px] inline-flex min-h-[50px] items-center justify-center rounded-[7px] bg-black px-8 py-3 [font-family:'Avenir_LT',Arial,sans-serif] text-[15px] font-bold uppercase leading-none tracking-[0.03em] text-white transition-colors hover:bg-[#222] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd45a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] sm:min-h-[52px] sm:text-[17px]"
              }
              type="submit"
            >
              {isReferenceVariant ? "SUBMIT" : "Send Message"}
            </button>

            {submitted ? (
              <p className="[font-family:'Avenir_LT',Arial,sans-serif] text-[15px] text-[#ffd45a]">
                Thanks for reaching out! We&apos;ll be in touch soon.
              </p>
            ) : null}
          </div>
        </form>
      </motion.div>

      {isAbout ? (
        <p className="absolute inset-x-0 top-[780px] hidden h-[87px] items-center justify-center [font-family:'Trirong',serif] text-[50px] font-bold text-white md:flex">
          YOU READY? LET&apos;S GROW!®
        </p>
      ) : null}
    </motion.section>
  );
}
