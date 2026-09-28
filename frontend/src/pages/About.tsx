import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { ContactSection } from "@/components/sections/ContactSection";
import { Link } from "react-router-dom";

const architectureImage = "/images/assets/about-architecture-reference.jpg";
const founderImage = "/images/assets/about-wd-brown-reference.png";

export function About(): JSX.Element {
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

            <Link
              className="absolute left-[20px] top-[365px] hidden h-[50px] w-[292px] items-center justify-center bg-[#99810d] [font-family:'Avenir_LT',Arial,sans-serif] text-[15px] font-normal tracking-[0.05em] text-white transition-colors hover:bg-[#ae8516] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] md:flex"
              to="/book-online"
            >
              LEARN MORE &gt;&gt;
            </Link>
          </div>
        </section>

        <section className="bg-white px-5 pb-[50px] pt-[50px] md:pb-[104px] md:pt-[60px]">
          <div className="mx-auto w-full max-w-[900px] space-y-[25.2px] [font-family:Arial,Helvetica,sans-serif] text-[18px] font-normal leading-[25.2px] text-[#414141] md:space-y-[36.4px] md:text-[26px] md:leading-[36.4px]">
            <div>
              <h2 className="font-bold text-black">About Us</h2>
              <p>
                Vision Buildaz, LLC, is a personal development platform and movement designed to
                help people move from pain to purpose, one breakthrough at a time.
              </p>
            </div>

            <p>
              Founded by award-winning entrepreneur, speaker, and mentor WD Brown, Vision Buildaz
              provides coaching, mentoring, and motivational tools for those who feel stuck,
              overlooked, or ready for their next chapter.
            </p>

            <p>
              Whether you&apos;re an entrepreneur, career professional, creative, or dreamer with
              vision, we help you unpack life’s challenges, connect them to your purpose, and build
              something that lasts. We don’t coach from a pedestal, we build beside you.
            </p>

            <div>
              <h2 className="font-normal text-black">Services</h2>
              <p>
                At Vision Buildaz, we offer real-life strategies and community-based support
                through:
              </p>
            </div>

            <ul className="list-disc pl-8 md:pl-[47px]">
              <li>1:1 and group coaching</li>
              <li>Motivational speaking and interactive workshops</li>
              <li>Books and digital resources</li>
              <li>Community-building events and strategic partnerships</li>
            </ul>

            <p>
              From launching a dream to changing careers, buying a home to setting up a legacy, we
              walk with you through the real stuff. With structure, support, and a no-fluff
              approach, we equip you to move forward with confidence and clarity.
            </p>

            <div>
              <p className="italic">
                “We’re not here to impress, we’re here to impact. We don’t just talk about success,
                we walk through the transformation with you.”
              </p>
              <p>- WD Brown, Founder &amp; CEO</p>
            </div>
          </div>
        </section>

        <ContactSection variant="about" />
      </main>

      <div className="[&_footer>div>p]:hidden [&_footer>div>div>p]:after:content-['_|_Miami,_Florida'] [&_footer]:pt-[10px] sm:[&_footer]:pt-6">
        <Copyright />
      </div>
    </>
  );
}
