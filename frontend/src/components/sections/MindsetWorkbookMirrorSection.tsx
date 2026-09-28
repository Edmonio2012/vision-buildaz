import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { Link } from "react-router-dom";

interface MindsetWorkbookMirrorSectionProps {
  showOrderNow?: boolean;
}

export function MindsetWorkbookMirrorSection({
  showOrderNow = true
}: MindsetWorkbookMirrorSectionProps): JSX.Element {
  const [showFullCopy, setShowFullCopy] = useState(false);

  return (
    <>
      <motion.section
        className="bg-[#fffffe] px-5 py-16 sm:px-8 md:py-24"
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mx-auto grid w-full max-w-[980px] grid-cols-1 items-center gap-12 lg:grid-cols-[380px_minmax(0,1fr)] lg:gap-16">
          <motion.div
            className="order-1 mx-auto w-full max-w-[330px] sm:max-w-[360px] lg:max-w-[380px]"
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.62, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="aspect-[406/640] w-full overflow-hidden border-2 border-[#1b244f] bg-white">
              <img
                alt="Mindset Before Millions workbook cover"
                className="h-full w-full object-cover"
                loading="lazy"
                src="/images/assets/mindset-before-millions-workbook.png"
              />
            </div>
          </motion.div>

          <motion.div
            className="order-2 flex flex-col items-start gap-9"
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.66, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex max-w-[500px] flex-col gap-7 border-l-[5px] border-[#e6c214] pl-5 sm:pl-7">
              {!showFullCopy ? (
                <p className="[font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[19px] font-normal leading-[1.6] text-[#414141] sm:text-[21px] lg:text-[23px]">
                  Transformation doesn&apos;t happen just by reading, it happens through{" "}
                  <strong className="font-normal text-[#1b244f]">reflection</strong>. The Mindset
                  Before Millions Workbook is the practical companion to the book.{" "}
                  <button
                    className="font-normal text-[#978819] underline decoration-[#e6c214] underline-offset-4 transition hover:text-[#1b244f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c214] focus-visible:ring-offset-2"
                    onClick={() => setShowFullCopy(true)}
                    type="button"
                  >
                    Continue reading
                  </button>
                </p>
              ) : (
                <p className="[font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[19px] font-normal leading-[1.6] text-[#414141] sm:text-[21px] lg:text-[23px]">
                  Transformation doesn&apos;t happen just by reading, it happens through{" "}
                  <strong className="font-normal text-[#1b244f]">reflection</strong>. The Mindset
                  Before Millions Workbook is the practical companion to the book, created to help
                  you apply its principles to your own life. Through{" "}
                  <strong className="font-normal text-[#1b244f]">guided prompts</strong> and
                  dedicated journaling space, this workbook invites you to examine how your pursuit
                  of success is impacting your{" "}
                  <strong className="font-normal text-[#1b244f]">
                    health, relationships, boundaries, and sense of fulfillment
                  </strong>
                  .
                </p>
              )}
            </div>

            {showOrderNow ? (
              <Link
                to="/mindset"
                className="group inline-flex min-h-[52px] items-center gap-3 rounded-[7px] bg-black px-7 [font-family:'Avenir_LT',Arial,sans-serif] text-[14px] font-bold uppercase tracking-[0.08em] text-white transition hover:bg-[#1b244f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c214] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
              >
                <span>Order Now</span>
                <ArrowRight
                  aria-hidden="true"
                  className="h-4 w-4 transition-transform group-hover:translate-x-1"
                />
              </Link>
            ) : null}
          </motion.div>
        </div>
      </motion.section>
      <div
        aria-hidden="true"
        className="h-[70px] w-full bg-[url('/images/assets/subheader-bg.jpg')] bg-cover bg-center"
      />
    </>
  );
}
