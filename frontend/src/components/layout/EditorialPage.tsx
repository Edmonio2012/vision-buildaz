import { motion } from "framer-motion";
import { ReactNode } from "react";

interface EditorialPageProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  lead: string;
  imageAlt: string;
  imageSrc: string;
  imageHeight?: number;
  imageWidth?: number;
  children: ReactNode;
  aside?: ReactNode;
}

export function EditorialPage({
  eyebrow,
  title,
  subtitle,
  lead,
  imageAlt,
  imageSrc,
  imageHeight,
  imageWidth,
  children,
  aside
}: EditorialPageProps): JSX.Element {
  return (
    <main className="bg-white text-[#263652]">
      <section className="vb-architectural-surface relative isolate overflow-hidden">
        <div className="mx-auto grid min-h-[470px] w-full max-w-[1060px] items-end gap-8 px-6 pt-12 sm:px-8 md:grid-cols-[1.06fr_0.94fr] md:items-center md:pt-0 lg:min-h-[575px] lg:px-10">
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 pb-10 md:pb-0"
            initial={{ opacity: 0, y: 18 }}
            transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="[font-family:'Trirong',Georgia,serif] text-[14px] font-bold uppercase tracking-[0.18em] text-[#ffd45a] sm:text-[16px]">
              {eyebrow}
            </p>
            <h1 className="mt-4 max-w-[650px] [font-family:'dinneuzeitgroteskltw01-_812426','Arial_Narrow',sans-serif] text-[clamp(2.65rem,7vw,4.5rem)] font-bold uppercase leading-[0.98] tracking-[-0.035em] text-white [text-shadow:0_3px_2px_rgba(0,0,0,0.24)]">
              {title}
            </h1>
            {subtitle ? (
              <p className="mt-5 [font-family:'avenida-w01','Arial_Narrow',sans-serif] text-[21px] leading-[1.25] text-[#ffd45a] sm:text-[26px]">
                {subtitle}
              </p>
            ) : null}
            <p className="mt-6 max-w-[620px] [font-family:'avenida-w01','Arial_Narrow',sans-serif] text-[20px] leading-[1.45] text-white sm:text-[24px] lg:text-[28px]">
              {lead}
            </p>
          </motion.div>

          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="relative z-10 mx-auto flex h-full w-full max-w-[430px] items-end justify-center"
            initial={{ opacity: 0, y: 22 }}
            transition={{ delay: 0.08, duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
          >
            <img
              alt={imageAlt}
              className="max-h-[430px] w-full object-contain object-bottom md:max-h-[520px]"
              fetchPriority="high"
              height={imageHeight}
              src={imageSrc}
              width={imageWidth}
            />
          </motion.div>
        </div>
      </section>

      <div className="vb-gold-strip flex min-h-[104px] items-center justify-center px-6 py-6 sm:min-h-[124px]">
        <p className="vb-serif text-center text-[26px] font-bold leading-[1.15] text-white [text-shadow:0_3px_2px_rgba(27,36,79,0.35)] sm:text-[34px]">
          {title}
        </p>
      </div>

      <section className="bg-white px-6 py-12 sm:px-8 lg:py-16">
        <div
          className={`mx-auto grid w-full max-w-[966px] gap-10 ${
            aside ? "lg:grid-cols-[minmax(0,1.28fr)_minmax(260px,0.72fr)] lg:gap-14" : ""
          }`}
        >
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="min-w-0"
            initial={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>

          {aside ? (
            <motion.aside
              animate={{ opacity: 1, y: 0 }}
              className="flex min-w-0 flex-col gap-6 border-t-[9px] border-[#ae8516] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
              initial={{ opacity: 0, y: 16 }}
              transition={{ delay: 0.08, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              {aside}
            </motion.aside>
          ) : null}
        </div>
      </section>
    </main>
  );
}
