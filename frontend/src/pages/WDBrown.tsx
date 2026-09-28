import { useEffect } from "react";

import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { ContactSection } from "@/components/sections/ContactSection";
import { WDBrownIntroSection } from "@/components/sections/WDBrownIntroSection";
import { WDBrownTextSection } from "@/components/sections/WDBrownTextSection";

export function WDBrown(): JSX.Element {
  useEffect(() => {
    const previousTitle = document.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;

    document.title = "Our Founder | WD Brown | Vision Buildaz";
    if (description) {
      description.content =
        "Meet WD Brown, founder of Vision Buildaz, and learn how his message of clarity, focus, and wholeness shapes the work behind You Ready? Let's Grow!.";
    }

    return () => {
      document.title = previousTitle;
      if (description && previousDescription) {
        description.content = previousDescription;
      }
    };
  }, []);

  return (
    <>
      <BrandHeader />

      <main>
        <WDBrownIntroSection />
        <WDBrownTextSection />
        <ContactSection variant="founder" />
      </main>

      <div className="[&_footer>div>p]:hidden [&_footer>div>div>p]:after:content-['_|_Miami,_Florida'] [&_footer]:min-h-[112px] [&_footer]:pb-[26px] [&_footer]:pt-[10px] sm:[&_footer]:min-h-[135px] sm:[&_footer]:pb-11 sm:[&_footer]:pt-6">
        <Copyright />
      </div>
    </>
  );
}
