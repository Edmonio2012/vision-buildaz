import { AnimatePresence, motion } from "framer-motion";

import { ContentItemCard } from "@/components/sections/Classroom/ContentItemCard";
import type { Course } from "@/data/courses";

interface CourseDetailPanelProps {
  completedItems: Record<string, boolean>;
  course: Course | undefined;
  progress: number;
  onToggleItem: (itemId: string) => void;
}

export function CourseDetailPanel({
  completedItems,
  course,
  progress,
  onToggleItem
}: CourseDetailPanelProps): JSX.Element {
  return (
    <AnimatePresence mode="wait">
      {course ? (
        <motion.div
          className="w-full min-w-0 overflow-hidden border border-[#c8c4ba] bg-[#f7f7f5]"
          key={course.id}
          initial={{ opacity: 0, height: 0, y: 20 }}
          animate={{ opacity: 1, height: "auto", y: 0 }}
          exit={{ opacity: 0, height: 0, y: 14 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex flex-col gap-6 border-b-4 border-[#ffd45a] bg-[#1b244f] p-6 text-white sm:p-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex min-w-0 max-w-[720px] flex-col gap-3">
                <p className="[font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.22em] text-[#ffd45a]">
                  Course Detail
                </p>
                <h2 className="break-words [font-family:'Trirong',Georgia,serif] text-[28px] font-bold leading-tight text-white sm:text-[36px]">
                  {course.title}
                </h2>
                <p className="[font-family:'Poppins',Arial,sans-serif] text-[14px] leading-[1.75] text-white/80 sm:text-[15px]">
                  {course.description}
                </p>
              </div>
              <div className="flex min-w-0 flex-col gap-2 lg:min-w-[220px]">
                <div className="flex items-center justify-between [font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.16em] text-[#ffd45a]">
                  <span>Progress</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1.5 overflow-hidden bg-white/20">
                  <div
                    className="h-full bg-[#ffd45a] transition-[width] duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <motion.div
            className="flex flex-col gap-4 p-4 sm:p-6"
            initial="hidden"
            animate="show"
            variants={{
              hidden: {},
              show: {
                transition: {
                  staggerChildren: 0.08
                }
              }
            }}
          >
            {course.items.map((item) => (
              <motion.div
                key={item.id}
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  show: { opacity: 1, y: 0 }
                }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              >
                <ContentItemCard
                  item={item}
                  isComplete={Boolean(completedItems[item.id])}
                  onToggle={() => onToggleItem(item.id)}
                />
              </motion.div>
            ))}

            {/* Quiz/exercise cards can be added here later when the course needs interactive checks. */}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
