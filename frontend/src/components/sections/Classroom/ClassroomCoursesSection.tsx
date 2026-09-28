import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

import { CourseCard } from "@/components/sections/Classroom/CourseCard";
import { useCourseProgress } from "@/components/sections/Classroom/useCourseProgress";
import { ADMIN_DATA_EVENT, getVisibleCourses } from "@/lib/adminData";

export function ClassroomCoursesSection(): JSX.Element {
  const { getCourseProgress } = useCourseProgress();
  const [courses, setCourses] = useState(() => getVisibleCourses());
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeTag, setActiveTag] = useState("All");

  useEffect(() => {
    const refreshCourses = (): void => setCourses(getVisibleCourses());

    window.addEventListener(ADMIN_DATA_EVENT, refreshCourses);
    window.addEventListener("storage", refreshCourses);

    return () => {
      window.removeEventListener(ADMIN_DATA_EVENT, refreshCourses);
      window.removeEventListener("storage", refreshCourses);
    };
  }, []);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(courses.map((course) => course.category).filter(Boolean)))],
    [courses]
  );
  const tags = useMemo(
    () => ["All", ...Array.from(new Set(courses.flatMap((course) => course.tags ?? [])))],
    [courses]
  );
  const filteredCourses = useMemo(
    () =>
      courses.filter((course) => {
        const categoryMatch = activeCategory === "All" || course.category === activeCategory;
        const tagMatch = activeTag === "All" || (course.tags ?? []).includes(activeTag);
        return categoryMatch && tagMatch;
      }),
    [activeCategory, activeTag, courses]
  );

  return (
    <section className="bg-white text-[#1b244f]" id="course-library">
      <div className="bg-[url('/images/assets/subheader-bg.jpg')] bg-cover bg-center px-6 py-8 text-center sm:px-8 md:py-10">
        <h2 className="[font-family:'Trirong',Georgia,serif] text-[27px] font-bold leading-tight text-white drop-shadow-[0_2px_2px_rgba(27,36,79,0.28)] sm:text-[32px] md:text-[38px]">
          Course Library
        </h2>
      </div>

      <div className="mx-auto flex w-full max-w-[980px] flex-col gap-9 px-6 py-14 md:px-0 md:py-16">
        <div className="mx-auto flex max-w-[760px] flex-col gap-4 text-center">
          <p className="[font-family:'Trirong',Georgia,serif] text-[26px] font-bold leading-[1.25] text-[#1b244f] sm:text-[32px]">
            Choose your next lesson path.
          </p>
          <p className="[font-family:'Poppins',Arial,sans-serif] text-[15px] leading-[1.8] text-[#414141] sm:text-[16px]">
            Each course opens on its own page with a dedicated resource list. Mark items complete as
            you learn, and your progress will stay saved in this browser.
          </p>
        </div>

        <div className="flex flex-col gap-4 border-y border-[#1b244f]/20 bg-[#f7f7f5] px-4 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {categories.map((category) => (
              <button
                className={`min-h-10 border px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.1em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f] ${
                  activeCategory === category
                    ? "border-[#1b244f] bg-[#1b244f] text-white"
                    : "border-[#c8c4ba] bg-white text-[#414141] hover:border-[#ae8516] hover:text-[#1b244f]"
                }`}
                key={category}
                onClick={() => setActiveCategory(category)}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {tags.map((tag) => (
              <button
                className={`min-h-9 border px-3 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.08em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f] ${
                  activeTag === tag
                    ? "border-[#e6c214] bg-[#ffd45a] text-[#1b244f]"
                    : "border-[#c8c4ba] bg-white text-[#414141] hover:border-[#ae8516]"
                }`}
                key={tag}
                onClick={() => setActiveTag(tag)}
                type="button"
              >
                {tag === "All" ? "All Tags" : tag}
              </button>
            ))}
          </div>
        </div>

        <motion.div
          className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, amount: 0.18 }}
          variants={{
            hidden: {},
            show: {
              transition: {
                staggerChildren: 0.1
              }
            }
          }}
        >
          {filteredCourses.length > 0 ? (
            filteredCourses.map((course) => (
              <motion.div
                key={course.id}
                variants={{
                  hidden: { opacity: 0, y: 22 },
                  show: { opacity: 1, y: 0 }
                }}
                transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
              >
                <CourseCard
                  course={course}
                  progress={getCourseProgress(course.items.map((item) => item.id))}
                />
              </motion.div>
            ))
          ) : (
            <div className="col-span-full border border-[#c8c4ba] bg-[#f7f7f5] p-8 text-center [font-family:'Poppins',Arial,sans-serif] text-[#414141]">
              No courses match the selected filters.
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
