import { motion } from "framer-motion";
import { FormEvent, useState } from "react";

import { FounderResourceLinks } from "@/components/sections/FounderResourceLinks";
import { createId, getContactSubmissions, STORAGE_KEYS, writeJson } from "@/lib/adminData";

interface ContactPageFormData {
  email: string;
  subject: string;
  message: string;
}

interface ContactPageFormErrors {
  email?: string;
  subject?: string;
  message?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const initialForm: ContactPageFormData = {
  email: "",
  subject: "",
  message: ""
};

const fieldClass =
  "w-full rounded-[12px] border border-[#e6c214] bg-[#e6c214] px-4 text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[15px] text-black outline-none transition-colors placeholder:text-black/70 hover:bg-[#edca20] focus:border-[#ffd45a] focus:bg-[#ffd45a] focus:ring-2 focus:ring-white/80";

const labelClass =
  "mb-2 block h-[13px] text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] font-bold uppercase leading-[13px] text-white";

export function ContactPageSection(): JSX.Element {
  const [form, setForm] = useState<ContactPageFormData>(initialForm);
  const [errors, setErrors] = useState<ContactPageFormErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const formError = (message: string | undefined, id: string): JSX.Element | null =>
    message ? (
      <p
        className="mt-1.5 text-center [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] text-[#ffd45a]"
        id={id}
        role="alert"
      >
        {message}
      </p>
    ) : null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const validationErrors: ContactPageFormErrors = {};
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

  const hasErrors = Object.values(errors).some(Boolean);

  return (
    <motion.section
      className="relative min-h-[1010px] bg-[#1b244f] px-5 pb-[46px] pt-5 text-white md:min-h-[924px] md:px-8 md:pb-[46px] md:pt-[25px]"
      initial={{ opacity: 0, y: 32 }}
      transition={{ duration: 0.68, ease: [0.22, 1, 0.36, 1] }}
      viewport={{ once: true, amount: 0.12 }}
      whileInView={{ opacity: 1, y: 0 }}
    >
      <motion.div
        className="mx-auto flex w-full max-w-[980px] flex-col items-center text-center"
        initial={{ opacity: 0 }}
        transition={{ duration: 0.55, delay: 0.08 }}
        viewport={{ once: true, amount: 0.12 }}
        whileInView={{ opacity: 1 }}
      >
        <h2 className="flex h-[40px] w-full items-center justify-center [font-family:'Trirong',serif] text-[23px] font-bold leading-normal text-white md:h-[87px] md:text-[50px]">
          LET&apos;S STAY IN TOUCH
        </h2>

        <p className="mt-10 min-h-[310px] w-full max-w-[807px] [font-family:'Raleway_Local',Arial,sans-serif] text-[19px] font-normal leading-[26.6px] text-white md:mt-6 md:h-[156px] md:min-h-0 md:text-[25px] md:leading-[35px]">
          Are you ready to take the next step toward achieving your goals? Contact Vision Buildaz
          today to schedule a consultation. Whether you’re interested in one-on-one coaching,
          workshops, or financial mentorship, we’re here to help. You Ready? Let’s Grow!®
        </p>

        <form
          className="mt-10 flex w-full max-w-[472px] flex-col items-center md:mt-2 md:min-h-[508px] md:pt-[47px] lg:-translate-x-[13px]"
          noValidate
          onSubmit={handleSubmit}
        >
          <p className="h-[30px] [font-family:'Avenir_LT',Arial,sans-serif] text-[17px] font-normal leading-[23.8px] text-white md:text-[20px] md:leading-7">
            Please Complete Form Details
          </p>

          <div className="mx-auto mt-5 flex w-[calc(100%-20px)] max-w-[410px] flex-col md:mt-[28px]">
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

            <div className="mt-[10px] md:mt-5">
              <label className={labelClass} htmlFor="contact-message">
                ADD MESSAGE
              </label>
              <textarea
                aria-describedby={errors.message ? "contact-message-error" : undefined}
                aria-invalid={Boolean(errors.message)}
                className={`${fieldClass} h-[66px] resize-none py-3 md:h-[108px] md:pb-[3px] md:pt-[11.25px]`}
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
          </div>

          <div
            className={`${hasErrors ? "mt-4 md:mt-4" : "mt-[-10px] md:mt-[-26px]"} flex flex-col items-center gap-4`}
          >
            <button
              className="inline-flex h-[42px] w-[120px] items-center justify-center rounded-[10px] bg-black [font-family:'Avenir_LT',Arial,sans-serif] text-[16px] font-bold uppercase leading-none text-white transition-colors hover:bg-[#222] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd45a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] md:h-[50px] md:w-[144px]"
              type="submit"
            >
              SUBMIT
            </button>

            {submitted ? (
              <p
                aria-live="polite"
                className="[font-family:'Avenir_LT',Arial,sans-serif] text-[15px] text-[#ffd45a]"
                role="status"
              >
                Thanks for reaching out! We&apos;ll be in touch soon.
              </p>
            ) : null}
          </div>
        </form>

        <FounderResourceLinks
          className={`${hasErrors ? "mt-5 md:mt-5" : "mt-5 md:mt-[-6px]"} lg:-translate-x-[10px]`}
        />
      </motion.div>
    </motion.section>
  );
}
