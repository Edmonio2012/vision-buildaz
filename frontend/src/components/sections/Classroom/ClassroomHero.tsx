import { motion } from "framer-motion";
import { ArrowRight, GraduationCap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ADMIN_DATA_EVENT, getCoursesData, getVisibleCourses } from "@/lib/adminData";

export function ClassroomHero(): JSX.Element {
  const [classroomData, setClassroomData] = useState(() => getCoursesData());
  const visibleCourses = useMemo(() => getVisibleCourses(), [classroomData]);
  const totalItems = visibleCourses.reduce((sum, course) => sum + course.items.length, 0);

  useEffect(() => {
    const refreshClassroom = (): void => setClassroomData(getCoursesData());

    window.addEventListener(ADMIN_DATA_EVENT, refreshClassroom);
    window.addEventListener("storage", refreshClassroom);

    return () => {
      window.removeEventListener(ADMIN_DATA_EVENT, refreshClassroom);
      window.removeEventListener("storage", refreshClassroom);
    };
  }, []);

  return (
    <motion.section
      className="relative w-full overflow-hidden bg-[#1b244f] text-white"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="absolute inset-0 bg-[url('/images/assets/books-promo-bg.jpg')] bg-cover bg-center opacity-30" />
      <div className="absolute inset-0 bg-[#1b244f]/82" />
      <div className="absolute inset-x-0 top-0 h-px bg-[#ffd45a]/70" />

      <div className="relative mx-auto grid min-h-[520px] w-full min-w-0 max-w-[980px] grid-cols-[minmax(0,1fr)] items-end px-6 pt-12 md:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] md:px-0 md:pt-0 lg:min-h-[574px]">
        <div className="flex w-full min-w-0 max-w-full flex-col gap-6 justify-self-center pb-10 text-center md:max-w-[525px] md:justify-self-start md:pb-16 md:text-left">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-center gap-3 md:justify-start">
              <span className="h-px w-9 bg-[#ffd45a]" aria-hidden="true" />
              <p className="[font-family:'Poppins',Arial,sans-serif] text-[12px] font-medium uppercase tracking-[0.22em] text-[#ffd45a] sm:text-[13px]">
                Digital Classroom
              </p>
            </div>
            <h1 className="max-w-full break-words [font-family:'avenida-w01','Poppins',sans-serif] text-[31px] font-normal leading-[1.12] text-white sm:text-[46px] md:text-[58px]">
              {classroomData.hero.headline}
            </h1>
          </div>

          <p className="max-w-[470px] [font-family:'Poppins',Arial,sans-serif] text-[16px] font-normal leading-[1.75] text-white/90 sm:text-[18px]">
            {classroomData.hero.subtext}
          </p>

          <div className="flex flex-col justify-center gap-3 sm:flex-row md:justify-start">
            <a
              className="inline-flex min-h-[46px] items-center justify-center gap-2 bg-[#ffd45a] px-6 [font-family:'Poppins',Arial,sans-serif] text-[12px] font-medium uppercase tracking-[0.12em] text-[#1b244f] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              href="#growth-planner"
            >
              Build Your Plan
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <a
              className="inline-flex min-h-[46px] items-center justify-center border border-white px-6 [font-family:'Poppins',Arial,sans-serif] text-[12px] font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-white hover:text-[#1b244f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd45a]"
              href="#course-library"
            >
              View Courses
            </a>
          </div>
        </div>

        <div className="relative mx-auto flex h-full w-full min-w-0 max-w-[430px] items-end justify-center md:justify-end lg:max-w-[470px]">
          <img
            alt="WD Brown seated"
            className="relative z-10 h-auto max-h-[420px] w-full object-contain object-bottom sm:max-h-[470px] lg:max-h-[530px]"
            loading="lazy"
            src="/images/assets/yrlgd-hero-founder.png"
          />
          <div className="absolute bottom-7 right-0 z-20 hidden items-center gap-3 border-l-4 border-[#ffd45a] bg-white px-5 py-3 md:flex">
            <GraduationCap className="h-6 w-6 text-[#ae8516]" aria-hidden="true" />
            <p className="[font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.12em] text-[#1b244f]">
              {visibleCourses.length} courses · {totalItems} resources
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
