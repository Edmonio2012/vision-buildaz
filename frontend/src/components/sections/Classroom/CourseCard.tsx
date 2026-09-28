import { motion } from "framer-motion";
import { CheckCircle2, ChevronDown, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";

import type { Course } from "@/data/courses";

interface CourseCardProps {
  course: Course;
  progress: number;
}

export function CourseCard({ course, progress }: CourseCardProps): JSX.Element {
  const completed = progress === 100;

  return (
    <motion.div className="h-full" whileHover={{ y: -2 }} whileTap={{ scale: 0.99 }}>
      <Link
        className="group flex h-full flex-col overflow-hidden border border-[#c8c4ba] bg-white text-left transition-colors duration-300 hover:border-[#ae8516] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
        to={`/youreadyletsgrowdigital/${course.id}`}
      >
        <div
          className="relative h-[184px] border-b border-[#c8c4ba] bg-[#1b244f] bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(140deg, rgba(27,36,79,0.22), rgba(27,36,79,0.82)), url('${course.thumbnail ?? ""}')`
          }}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-[#ffd45a]" />
          <div className="absolute left-4 top-4 border border-white/30 bg-[#1b244f]/90 px-3 py-1.5 [font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.16em] text-white">
            {course.items.length} items
          </div>
          {completed ? (
            <div className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center bg-[#ffd45a] text-[#1b244f]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col gap-5 p-5">
          <div className="flex flex-col gap-3">
            <h3 className="[font-family:'Trirong',Georgia,serif] text-[22px] font-bold leading-[1.25] text-[#1b244f]">
              {course.title}
            </h3>
            <p className="[font-family:'Poppins',Arial,sans-serif] text-[13px] leading-[1.7] text-[#414141]">
              {course.description}
            </p>
          </div>

          <div className="mt-auto flex flex-col gap-3">
            <div className="flex items-center justify-between gap-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.09em] text-[#414141]">
              <span className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-[#ae8516]" aria-hidden="true" />
                {progress}% complete
              </span>
              <ChevronDown
                className="-rotate-90 h-5 w-5 text-[#1b244f] transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </div>
            <div className="h-1.5 overflow-hidden bg-[#e7e4dd]">
              <div
                className="h-full bg-[#e6c214] transition-[width] duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <span className="flex min-h-[44px] items-center justify-center bg-[#1b244f] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.14em] text-white transition-colors group-hover:bg-[#ae8516]">
            {progress > 0 ? "Continue Course" : "Open Course"}
          </span>
        </div>
      </Link>
    </motion.div>
  );
}
