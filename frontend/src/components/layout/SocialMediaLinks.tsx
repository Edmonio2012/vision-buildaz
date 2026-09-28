import { FaFacebookF, FaLinkedinIn } from "react-icons/fa6";
import { SiInstagram, SiTiktok, SiYoutube } from "react-icons/si";
import { Globe2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ADMIN_DATA_EVENT, getSocialLinksData, type SocialLinkData } from "@/lib/adminData";

type SocialVariant = 1 | 2 | "band" | "inline" | "footer" | "squares";

interface SocialMediaLinksProps {
  variant?: SocialVariant;
}

const ICONS: Record<SocialLinkData["icon"], JSX.Element> = {
  TikTok: <SiTiktok className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />,
  Instagram: <SiInstagram className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />,
  YouTube: <SiYoutube className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />,
  Facebook: <FaFacebookF className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />,
  LinkedIn: <FaLinkedinIn className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />,
  Globe: <Globe2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
};

function linksContent(linkClassName: string, links: SocialLinkData[]): JSX.Element[] {
  return links.map(({ id, label, href, icon }) => (
    <a
      key={id}
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className={linkClassName}
    >
      {ICONS[icon] ?? ICONS.Globe}
    </a>
  ));
}

export function SocialMediaLinks({ variant = "inline" }: SocialMediaLinksProps): JSX.Element {
  const resolvedVariant = variant === 1 ? "inline" : variant === 2 ? "squares" : variant;
  const [storedLinks, setStoredLinks] = useState(() => getSocialLinksData());
  const visibleLinks = useMemo(() => storedLinks.filter((link) => link.visible), [storedLinks]);

  useEffect(() => {
    const refreshLinks = (): void => setStoredLinks(getSocialLinksData());

    window.addEventListener(ADMIN_DATA_EVENT, refreshLinks);
    window.addEventListener("storage", refreshLinks);

    return () => {
      window.removeEventListener(ADMIN_DATA_EVENT, refreshLinks);
      window.removeEventListener("storage", refreshLinks);
    };
  }, []);

  if (resolvedVariant === "band") {
    return (
      <section className="vb-gold-strip flex min-h-[86px] w-full items-center px-5 py-5 sm:px-8">
        <div className="mx-auto flex w-full max-w-[980px] flex-wrap items-center justify-center gap-3 sm:gap-4">
          {linksContent(
            "flex h-10 w-10 items-center justify-center rounded-full border border-[#1b244f]/15 bg-white text-[#1b244f] transition-colors hover:bg-[#1b244f] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2 focus-visible:ring-offset-[#e6c214] sm:h-11 sm:w-11",
            visibleLinks
          )}
        </div>
      </section>
    );
  }

  if (resolvedVariant === "footer") {
    return (
      <div className="flex items-center justify-center gap-2">
        {linksContent(
          "flex h-[25px] w-[25px] items-center justify-center rounded-full bg-white text-[#1b244f] transition-colors hover:bg-[#e6c214] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd45a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f]",
          visibleLinks
        )}
      </div>
    );
  }

  if (resolvedVariant === "squares") {
    const founderOrder = ["Instagram", "Facebook", "LinkedIn", "YouTube", "TikTok"] as const;
    const founderLinks = founderOrder
      .map((label) => visibleLinks.find((link) => link.label === label))
      .filter((link): link is SocialLinkData => Boolean(link));

    return (
      <div className="flex items-center justify-center gap-4 sm:gap-5">
        {linksContent(
          "flex h-10 w-10 items-center justify-center rounded-[2px] bg-[#1b244f] text-white transition-colors hover:bg-[#ae8516] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e6c214] focus-visible:ring-offset-2 sm:h-11 sm:w-11",
          founderLinks.length > 0 ? founderLinks : visibleLinks
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5 md:justify-end md:gap-3">
      {linksContent(
        "flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#1b244f] transition-colors hover:bg-[#ffd45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffd45a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b244f] sm:h-11 sm:w-11",
        visibleLinks
      )}
    </div>
  );
}
