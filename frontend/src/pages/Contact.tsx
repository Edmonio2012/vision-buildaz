import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { ContactPageSection } from "@/components/sections/ContactPageSection";

const architectureImage = "/images/assets/about-architecture-reference.jpg";
const founderImage = "/images/assets/about-wd-brown-reference.png";

export function Contact(): JSX.Element {
  return (
    <>
      <BrandHeader />

      <main>
        <section className="relative h-[301px] overflow-hidden bg-[#1b244f] md:h-[491px]">
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover opacity-[0.11]"
            src={architectureImage}
          />

          <div className="relative mx-auto h-full w-full max-w-[980px]">
            <h1 className="absolute left-[11px] top-[14px] z-10 m-0 whitespace-nowrap [font-family:'avenida-w01','Arial_Narrow',sans-serif] text-[29px] font-bold leading-[1.4] text-white md:left-[20px] md:top-[181px] md:w-[600px] md:text-[61px]">
              TAILORED MENTORSHIP
            </h1>

            <p className="absolute left-[11px] top-[58px] z-10 m-0 whitespace-nowrap [font-family:'Roboto_Local',Arial,sans-serif] text-[24px] font-bold leading-[1.4] text-white md:left-[20px] md:top-[256px] md:w-[600px] md:text-[58px]">
              &amp; COACHING
            </p>

            <img
              alt="WD Brown"
              className="absolute bottom-0 left-[44px] h-[189px] w-[229px] object-cover object-center md:bottom-[4px] md:left-[484px] md:h-[408px] md:w-[523px]"
              height={408}
              src={founderImage}
              width={523}
            />
          </div>
        </section>

        <ContactPageSection />
      </main>

      <div className="[&_footer>div>p]:hidden [&_footer>div>div>p]:after:content-['_|_Miami,_Florida'] [&_footer]:min-h-[112px] [&_footer]:pb-[26px] [&_footer]:pt-[10px] sm:[&_footer]:min-h-[135px] sm:[&_footer]:pb-11 sm:[&_footer]:pt-6">
        <Copyright />
      </div>
    </>
  );
}
