import { SocialMediaLinks } from "@/components/layout/SocialMediaLinks";

interface CopyrightProps {
  showSocial?: boolean;
}

export function Copyright({ showSocial = true }: CopyrightProps): JSX.Element {
  return (
    <footer className="bg-[#1b244f] px-5 pb-9 pt-8 text-center text-white sm:px-8 sm:pb-10 sm:pt-10">
      <div className="mx-auto flex w-full max-w-[980px] flex-col items-center gap-7">
        <p className="[font-family:'Trirong',serif] text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-white sm:text-[40px] lg:text-[50px]">
          YOU READY? LET&apos;S GROW!®
        </p>

        <div className="flex flex-col items-center gap-4">
          <p className="[font-family:'Trirong',serif] text-[13px] font-bold leading-[1.35] text-white sm:text-[16px] lg:text-[19px]">
            Copyright Vision Buildaz, LLC {new Date().getFullYear()}
          </p>
          {showSocial ? <SocialMediaLinks variant="footer" /> : null}
        </div>
      </div>
    </footer>
  );
}
