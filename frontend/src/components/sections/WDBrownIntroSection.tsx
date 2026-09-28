import { Globe2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ADMIN_DATA_EVENT, getSocialLinksData, type SocialLinkData } from "@/lib/adminData";

const founderSocialOrder: SocialLinkData["icon"][] = [
  "Instagram",
  "Facebook",
  "LinkedIn",
  "YouTube",
  "TikTok"
];

const founderSocialIcons: Partial<Record<SocialLinkData["icon"], string>> = {
  Instagram: "/images/assets/founder-social-instagram.png",
  Facebook: "/images/assets/founder-social-facebook.png",
  LinkedIn: "/images/assets/founder-social-linkedin.png",
  YouTube: "/images/assets/founder-social-youtube.png",
  TikTok: "/images/assets/founder-social-tiktok.png"
};

function socialRank(icon: SocialLinkData["icon"]): number {
  const rank = founderSocialOrder.indexOf(icon);
  return rank === -1 ? founderSocialOrder.length : rank;
}

export function WDBrownIntroSection(): JSX.Element {
  const [storedLinks, setStoredLinks] = useState(() => getSocialLinksData());
  const founderLinks = useMemo(
    () =>
      storedLinks
        .filter((link) => link.visible)
        .map((link, sourceIndex) => ({ link, sourceIndex }))
        .sort(
          (first, second) =>
            socialRank(first.link.icon) - socialRank(second.link.icon) ||
            first.sourceIndex - second.sourceIndex
        )
        .map(({ link }) => link),
    [storedLinks]
  );

  useEffect(() => {
    const refreshLinks = (): void => setStoredLinks(getSocialLinksData());

    window.addEventListener(ADMIN_DATA_EVENT, refreshLinks);
    window.addEventListener("storage", refreshLinks);

    return () => {
      window.removeEventListener(ADMIN_DATA_EVENT, refreshLinks);
      window.removeEventListener("storage", refreshLinks);
    };
  }, []);

  return (
    <>
      <section className="relative h-[345px] w-full overflow-hidden bg-[#1b244f] md:h-[639px]">
        <picture>
          <source
            media="(min-width: 768px)"
            srcSet="/images/assets/founder-hero-background-desktop.jpg"
          />
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.11]"
            src="/images/assets/founder-hero-background-mobile.jpg"
          />
        </picture>

        <h1 className="absolute left-5 top-[50px] z-10 m-0 w-[110px] [font-family:'avenida-w01',fantasy] text-[31px] font-bold leading-[43.4px] text-white md:left-[calc(50%-331px)] md:top-[56px] md:w-[450px] md:text-[71px] md:leading-[99.4px]">
          <span className="block">Author</span>
          <span className="block">Mentor</span>
          <span className="block">Speaker</span>
          <span className="block">Coach</span>
        </h1>

        <picture>
          <source media="(min-width: 768px)" srcSet="/images/assets/founder-wd-brown-desktop.png" />
          <img
            alt="WD Brown"
            className="absolute left-[calc(50%-79px)] top-5 h-[308px] w-[210px] max-w-none object-contain md:left-[calc(50%-57px)] md:top-[-8px] md:h-[628px] md:w-[504px]"
            height={308}
            src="/images/assets/founder-wd-brown-mobile.png"
            width={210}
          />
        </picture>
      </section>

      <section className="flex h-[52px] w-full items-start justify-center bg-white pt-3 md:h-[112px] md:pt-5">
        <ul
          aria-label="Social media"
          className="m-0 flex list-none items-center gap-5 p-0 md:-translate-x-[3px]"
        >
          {founderLinks.map((link) => {
            const iconPath = founderSocialIcons[link.icon];

            return (
              <li key={link.id}>
                <a
                  aria-label={link.label}
                  className="block h-7 w-7 transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2 md:h-[42px] md:w-[42px]"
                  href={link.href}
                  rel="noreferrer noopener"
                  target="_blank"
                >
                  {iconPath ? (
                    <img
                      alt=""
                      aria-hidden="true"
                      className="h-full w-full object-cover"
                      src={iconPath}
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-[#1b244f] text-white">
                      <Globe2 aria-hidden="true" className="h-4 w-4 md:h-5 md:w-5" />
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
