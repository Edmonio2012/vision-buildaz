import { Link } from "react-router-dom";

import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";

export function NotFound(): JSX.Element {
  return (
    <>
      <BrandHeader />
      <main className="relative isolate flex min-h-[540px] items-center justify-center overflow-hidden bg-[#1b244f] px-5 py-16 text-center sm:min-h-[620px] sm:px-8 sm:py-20">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[url('/images/assets/books-promo-bg.jpg')] bg-cover bg-center opacity-[0.14] mix-blend-luminosity"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[#1b244f]/90" />
        <div aria-hidden="true" className="absolute inset-5 border border-white/15 sm:inset-10" />
        <div className="relative z-10 flex w-full max-w-[820px] flex-col items-center border-y border-[#e6c214]/70 px-5 py-12 text-white sm:px-12 sm:py-16">
          <p className="[font-family:'Poppins',sans-serif] text-[72px] font-medium leading-none tracking-[-0.06em] text-[#e6c214] sm:text-[104px] lg:text-[132px]">
            404
          </p>
          <h1 className="mt-4 [font-family:'Trirong',Georgia,serif] text-[34px] font-bold leading-[1.08] sm:text-[44px] lg:text-[52px]">
            Page Not Found
          </h1>
          <p className="mt-6 max-w-[650px] [font-family:'Poppins',sans-serif] text-[16px] leading-[1.75] text-white/80 sm:text-[19px]">
            The page you&apos;re looking for may have moved, changed, or no longer exists.
          </p>
          <Link
            className="mt-9 inline-flex min-h-[54px] min-w-[230px] items-center justify-center rounded-[8px] bg-[#ffd45a] px-7 [font-family:Georgia,serif] text-[14px] italic text-[#353131] transition hover:bg-[#ffe18c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-4 focus-visible:ring-offset-[#1b244f]"
            to="/"
          >
            RETURN HOME &gt;&gt;
          </Link>
        </div>
      </main>
      <Copyright />
    </>
  );
}
