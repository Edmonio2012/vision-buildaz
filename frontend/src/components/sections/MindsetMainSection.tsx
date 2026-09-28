import { motion } from "framer-motion";
import { PhoneNumberField } from "@/components/ui/PhoneNumberField";

export function MindsetMainSection(): JSX.Element {
  return (
    <motion.section
      className="w-full overflow-hidden border-b-[8px] border-[#e6c214] bg-[#1b244f]"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="mx-auto w-full max-w-[980px] px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:px-0">
        <div className="mx-auto flex max-w-[820px] flex-col gap-3 text-center">
          <h2 className="[font-family:'Trirong',Georgia,serif] text-[28px] font-bold leading-[1.15] text-[#ffd45a] sm:text-[36px] md:text-[42px]">
            Mindset Before Millions
          </h2>
          <p className="[font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[34px] font-normal leading-[1.08] text-white sm:text-[46px] md:text-[54px]">
            Sign Up For Your $1 E-book Here
          </p>
        </div>

        <div className="mx-auto mt-10 grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-[minmax(0,1fr)_371px] lg:gap-10">
          <div className="flex flex-col gap-7 border-t-[8px] border-[#e6c214] bg-white px-5 py-7 sm:px-8 sm:py-9">
            <p className="[font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[18px] leading-[1.55] text-[#414141] sm:text-[20px]">
              Submit your information below and we&apos;ll send you the private purchase links for
              the <span className="text-[#1b244f]">Mindset Before Millions</span> book series.
            </p>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <label className="block [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] font-bold uppercase tracking-[0.08em] text-[#1b244f]">
                  Name *
                </label>
                <input
                  className="h-[58px] w-full rounded-[12px] border border-transparent bg-[#e6c214] px-4 [font-family:'Avenir_LT',Arial,sans-serif] text-[17px] text-[#1b244f] outline-none transition hover:bg-[#ffe18c] focus:bg-[#e5ebfa] focus:ring-2 focus:ring-[#1b244f]/25"
                  type="text"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="block [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] font-bold uppercase tracking-[0.08em] text-[#1b244f]">
                  Email *
                </label>
                <input
                  className="h-[58px] w-full rounded-[12px] border border-transparent bg-[#e6c214] px-4 [font-family:'Avenir_LT',Arial,sans-serif] text-[17px] text-[#1b244f] outline-none transition hover:bg-[#ffe18c] focus:bg-[#e5ebfa] focus:ring-2 focus:ring-[#1b244f]/25"
                  type="email"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="block [font-family:'Avenir_LT',Arial,sans-serif] text-[13px] font-bold uppercase tracking-[0.08em] text-[#1b244f]">
                  Phone
                </label>
                <PhoneNumberField
                  codeClassName="!h-[58px] !rounded-[12px] !border-transparent !bg-[#e6c214] !shadow-none hover:!bg-[#ffe18c] focus:!bg-[#e5ebfa]"
                  defaultCountry="US"
                  errorClassName="!text-[#8c1d18]"
                  inputClassName="!h-[58px] !rounded-[12px] !border-transparent !bg-[#e6c214] hover:!bg-[#ffe18c] focus:!bg-[#e5ebfa]"
                />
              </div>
            </div>

            <button
              className="min-h-[54px] w-full rounded-[8px] bg-black px-6 [font-family:'Avenir_LT',Arial,sans-serif] text-[15px] font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#1b244f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2"
              type="button"
            >
              Submit
            </button>
          </div>

          <div className="mx-auto w-full max-w-[371px] border-b-[8px] border-[#e6c214] lg:max-w-none">
            <img
              alt="WD Brown holding Mindset Before Millions book"
              className="aspect-[371/461] h-auto w-full object-cover"
              loading="lazy"
              src="/images/assets/mindset-main-founder.png"
            />
          </div>
        </div>
      </div>
    </motion.section>
  );
}
