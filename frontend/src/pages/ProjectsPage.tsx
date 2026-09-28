import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { EditorialPage } from "@/components/layout/EditorialPage";
import { Link } from "react-router-dom";

export function ProjectsPage(): JSX.Element {
  return (
    <>
      <BrandHeader />
      <EditorialPage
        eyebrow="VISION TO ACTION"
        imageAlt="Vision Buildaz books and resources"
        imageHeight={628}
        imageSrc="/images/assets/books-promo-founder.png"
        imageWidth={504}
        lead="Vision Buildaz projects turn personal growth, education, and community support into practical resources people can use."
        subtitle="Books. Courses. Conversations."
        title="Projects"
        aside={
          <div className="vb-gold-strip px-6 py-8 text-[#1b244f]">
            <p className="[font-family:'Avenir_LT',Arial,sans-serif] text-[12px] font-bold uppercase tracking-[0.16em]">
              Featured Path
            </p>
            <p className="mt-4 [font-family:Arial,sans-serif] text-[17px] leading-[1.6]">
              Start with the digital classroom for guided lessons, planning tools, and next-step
              clarity.
            </p>
            <Link
              className="vb-dark-button mt-6 text-[13px] uppercase tracking-[0.08em]"
              to="/youreadyletsgrowdigital"
            >
              Explore Classroom
            </Link>
          </div>
        }
      >
        <div className="space-y-7 [font-family:Arial,sans-serif] text-[19px] leading-[1.62] text-[#263652] sm:text-[21px]">
          <p>
            Current Vision Buildaz work centers on resources that help people build from the inside
            out: books, guided digital learning, live teaching, and community conversations.
          </p>
          <p>
            Each project points back to the same message: before the millions, before the platform,
            and before the public win, the person doing the building has to become whole.
          </p>
          <p>
            More featured projects can be added here as new Vision Buildaz resources, events, and
            partnerships go live.
          </p>
        </div>
      </EditorialPage>
      <Copyright />
    </>
  );
}
