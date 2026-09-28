import { motion } from "framer-motion";
import { ArrowLeft, BookOpenCheck, Library } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";

import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { CourseDetailPanel } from "@/components/sections/Classroom/CourseDetailPanel";
import { useCourseProgress } from "@/components/sections/Classroom/useCourseProgress";
import { incrementCount, STORAGE_KEYS } from "@/lib/adminData";
import { getVisibleCourses } from "@/lib/adminData";
import type { Course } from "@/data/courses";

function readPreviewCourse(): Course | null {
  try {
    const stored = sessionStorage.getItem(STORAGE_KEYS.previewCourse);
    return stored ? (JSON.parse(stored) as Course) : null;
  } catch {
    return null;
  }
}

export function YouReadyLetsGrowDigitalCourse(): JSX.Element {
  const { courseId } = useParams();
  const [previewCourse, setPreviewCourse] = useState<Course | null>(() => readPreviewCourse());
  const courses = useMemo(() => getVisibleCourses(), []);
  const isPreview = Boolean(previewCourse && previewCourse.id === courseId);
  const course = isPreview ? previewCourse : courses.find((item) => item.id === courseId);
  const { completedItems, getCourseProgress, toggleItem } = useCourseProgress();

  useEffect(() => {
    if (course && !isPreview) incrementCount(STORAGE_KEYS.courseOpens, course.id);
  }, [course, isPreview]);

  if (!course) {
    return <Navigate replace to="/youreadyletsgrowdigital" />;
  }

  const progress = getCourseProgress(course.items.map((item) => item.id));

  return (
    <>
      <BrandHeader />
      {isPreview ? (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-4 border-b border-[#ae8516] bg-[#ffd45a] px-5 py-3 text-[#1b244f]">
          <p className="[font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.14em]">
            PREVIEW MODE - This is how students see this course
          </p>
          <button
            className="rounded-[5px] bg-[#1b244f] px-3 py-2 [font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-black"
            onClick={() => {
              sessionStorage.removeItem(STORAGE_KEYS.previewCourse);
              setPreviewCourse(null);
              window.close();
            }}
            type="button"
          >
            Close
          </button>
        </div>
      ) : null}
      <section className="overflow-hidden bg-white px-6 py-12 text-[#1b244f] md:py-16">
        <div className="mx-auto flex w-full max-w-[980px] flex-col gap-7">
          <Link
            className="flex min-h-[42px] w-fit items-center gap-2 border-b border-[#1b244f] [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.12em] text-[#1b244f] transition-colors hover:border-[#ae8516] hover:text-[#ae8516] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            to="/youreadyletsgrowdigital#course-library"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Course Library
          </Link>

          <motion.div
            className="relative grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6 overflow-hidden border-b-4 border-[#ffd45a] bg-[#1b244f] p-6 text-white sm:p-8 lg:grid-cols-[minmax(0,1fr)_260px]"
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="absolute inset-0 bg-[url('/images/assets/books-promo-bg.jpg')] bg-cover bg-center opacity-20" />
            <div className="relative flex min-w-0 flex-col gap-4">
              <p className="[font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.22em] text-[#ffd45a]">
                Course Page
              </p>
              <h1 className="max-w-full break-words [font-family:'Trirong',Georgia,serif] text-[28px] font-bold leading-tight text-white sm:text-[36px] lg:text-[42px]">
                {course.title}
              </h1>
              <p className="max-w-[650px] break-words [font-family:'Poppins',Arial,sans-serif] text-[14px] leading-[1.8] text-white/82 sm:text-[15px]">
                {course.description}
              </p>
            </div>

            <div className="relative flex min-w-0 flex-col justify-between gap-5 border-l-4 border-[#ffd45a] bg-white p-5">
              <div className="flex items-center gap-3">
                <BookOpenCheck className="h-7 w-7 text-[#ae8516]" aria-hidden="true" />
                <div>
                  <p className="[font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.14em] text-[#ae8516]">
                    Saved Progress
                  </p>
                  <p className="[font-family:'Trirong',Georgia,serif] text-[30px] font-bold leading-none text-[#1b244f]">
                    {progress}%
                  </p>
                </div>
              </div>
              <div className="h-1.5 overflow-hidden bg-[#e7e4dd]">
                <div
                  className="h-full bg-[#e6c214] transition-[width] duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="[font-family:'Poppins',Arial,sans-serif] text-[12px] leading-[1.6] text-[#414141]">
                {course.items.length} resources available on this course page.
              </p>
            </div>
          </motion.div>

          <CourseDetailPanel
            completedItems={completedItems}
            course={course}
            onToggleItem={toggleItem}
            progress={progress}
          />

          <div className="flex flex-col gap-4 border-b-4 border-[#ffd45a] bg-[#1b244f] p-5 text-white sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Library className="h-6 w-6 shrink-0 text-[#ffd45a]" aria-hidden="true" />
              <p className="[font-family:'Poppins',Arial,sans-serif] text-[13px] leading-[1.65] text-white/82">
                Ready for another path? Return to the main classroom and choose a different course.
              </p>
            </div>
            <Link
              className="flex min-h-[44px] shrink-0 items-center justify-center rounded-[5px] bg-[#ffd45a] px-5 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.12em] text-[#1b244f] transition-colors hover:bg-[#ffe18c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              to="/youreadyletsgrowdigital#course-library"
            >
              View All Courses
            </Link>
          </div>
        </div>
      </section>
      <Copyright />
    </>
  );
}
