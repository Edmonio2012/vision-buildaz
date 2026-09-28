import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { ContactSection } from "@/components/sections/ContactSection";
import { EditorialPage } from "@/components/layout/EditorialPage";
import { Link } from "react-router-dom";

const services = [
  { label: "ONE ON ONE CONSULTATION", slug: "one-on-one-consultation-1" },
  { label: "STRATEGIC PLANNING", slug: "strategic-planning" },
  { label: "ENTREPRENEURIAL COACHING", slug: "entrepreneurial-coaching" },
  { label: "FINANCIAL COACHING", slug: "financial-coaching" }
] as const;

export function BookOnline(): JSX.Element {
  return (
    <>
      <BrandHeader />
      <EditorialPage
        eyebrow="TAILORED MENTORSHIP"
        imageAlt="WD Brown"
        imageHeight={628}
        imageSrc="/images/assets/about-section1-founder.png"
        imageWidth={504}
        lead="Choose the kind of support that fits your current season, then schedule a focused session with Vision Buildaz."
        subtitle="Consultation. Strategy. Coaching."
        title="Book Online"
        aside={
          <div className="bg-[#1b244f] px-6 py-8 text-white">
            <p className="vb-serif text-[25px] font-bold leading-[1.35] text-[#ffd45a]">
              Build with structure, support, and practical next steps.
            </p>
            <p className="mt-4 [font-family:'Avenir_LT',Arial,sans-serif] text-[12px] font-bold uppercase tracking-[0.14em] text-white/75">
              Vision Buildaz Services
            </p>
          </div>
        }
      >
        <div className="space-y-8">
          <p className="[font-family:Arial,sans-serif] text-[19px] leading-[1.62] text-[#263652] sm:text-[21px]">
            Each service is designed for real-life decisions, next-step clarity, and grounded
            accountability. Pick the path that matches what you need right now.
          </p>

          <div className="divide-y divide-[#1b244f]/25 border-y border-[#1b244f]/25">
            {services.map((service) => (
              <div
                className="flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:justify-between"
                key={service.slug}
              >
                <p className="[font-family:'Roboto_Local',Arial,sans-serif] text-[18px] font-bold uppercase leading-[1.2] text-[#1b244f] sm:text-[20px]">
                  {service.label}
                </p>
                <Link
                  className="vb-gold-button !min-h-[46px] w-full !not-italic sm:w-auto"
                  to={`/booking-calendar/${service.slug}?referral=service_list_widget`}
                >
                  BOOK NOW
                </Link>
              </div>
            ))}
          </div>
        </div>
      </EditorialPage>

      <ContactSection />
      <Copyright />
    </>
  );
}
