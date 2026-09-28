import { BrandHeader } from "@/components/layout/BrandHeader";
import { Copyright } from "@/components/layout/Copyright";
import { ContactSection } from "@/components/sections/ContactSection";
import { PodcastComingSoonSection } from "@/components/sections/PodcastComingSoonSection";
import { WixDreamsSection } from "@/components/sections/WixDreamsSection";
import { WixFounderSection } from "@/components/sections/WixFounderSection";
import { WixInspiredIntroSection } from "@/components/sections/WixInspiredIntroSection";
import { WixIntroductionSection } from "@/components/sections/WixIntroductionSection";
import { WixServicesSection } from "@/components/sections/WixServicesSection";

export function NewHome(): JSX.Element {
  return (
    <>
      <BrandHeader />
      <main>
        <WixInspiredIntroSection />
        <WixIntroductionSection />
        <WixServicesSection />
        <WixFounderSection />
        <WixDreamsSection />
        <PodcastComingSoonSection />
        <ContactSection />
      </main>
      <Copyright />
    </>
  );
}
