import { motion } from "framer-motion";
import { useState } from "react";
import { HiBars3, HiXMark } from "react-icons/hi2";
import { Link, useLocation } from "react-router-dom";

const HeaderLinks = [
  { label: "Home", href: "/" },
  { label: "Let's Grow", href: "/youreadyletsgrowdigital" },
  { label: "About", href: "/about" },
  { label: "Our Founder", href: "/wdbrown" },
  { label: "Speaker", href: "/book-online" },
  { label: "Contact", href: "/contact" }
] as const;

const LogoSrc = "/images/logo/logo-reference.jpg";

function linkIsActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname === "/recenthome";
  if (href === "/youreadyletsgrowdigital") {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`) ||
      pathname === "/digital-classroom" ||
      pathname.startsWith("/digital-classroom/")
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BrandHeader(): JSX.Element {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();

  return (
    <motion.section
      animate={{ opacity: 1, y: 0 }}
      className="relative z-40 w-full bg-white"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="relative mx-auto hidden h-[320px] w-full max-w-[1280px] md:block">
        <Link
          aria-label="Vision Buildaz home"
          className="absolute left-1/2 top-0 h-[241px] w-[341px] -translate-x-1/2"
          to="/"
        >
          <motion.img
            alt="Vision Buildaz"
            animate={{ opacity: 1, scale: 1 }}
            className="h-[241px] w-[341px] object-cover"
            height={241}
            initial={{ opacity: 0, scale: 0.97 }}
            src={LogoSrc}
            transition={{ delay: 0.05, duration: 0.5 }}
            width={341}
          />
        </Link>

        <nav
          aria-label="Primary"
          className="absolute inset-x-0 top-[236px] flex h-[50px] items-center justify-center"
        >
          <ul className="flex items-center justify-center gap-8 lg:gap-10">
            {HeaderLinks.map((item) => {
              const active = linkIsActive(pathname, item.href);

              return (
                <li key={item.href}>
                  <Link
                    aria-current={active ? "page" : undefined}
                    className={`[font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[18px] leading-none transition-colors hover:text-[#978819] lg:text-[19px] ${
                      active ? "text-[#978819]" : "text-black"
                    }`}
                    to={item.href}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="relative mx-auto h-[266px] w-full max-w-[520px] px-4 md:hidden">
        <Link
          aria-label="Vision Buildaz home"
          className="absolute left-1/2 top-[63px] h-[131px] w-[186px] -translate-x-1/2"
          to="/"
        >
          <img
            alt="Vision Buildaz"
            className="h-[131px] w-[186px] object-cover"
            height={131}
            src={LogoSrc}
            width={186}
          />
        </Link>

        <button
          aria-controls="mobile-primary-menu"
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          className="absolute right-4 top-[75px] inline-flex h-[50px] w-[50px] items-center justify-center bg-white text-[#292929] transition hover:text-[#978819] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b244f] focus-visible:ring-offset-2"
          onClick={() => setMobileMenuOpen((open) => !open)}
          type="button"
        >
          {mobileMenuOpen ? (
            <HiXMark aria-hidden="true" className="h-8 w-8" />
          ) : (
            <HiBars3 aria-hidden="true" className="h-8 w-8" />
          )}
        </button>
      </div>

      <nav
        aria-label="Mobile primary"
        className={`absolute inset-x-0 top-[266px] z-50 mx-auto w-[calc(100%-2rem)] max-w-[420px] overflow-hidden border border-[#1b244f]/20 bg-[#e8e6e6] shadow-[0_18px_42px_rgba(27,36,79,0.2)] transition-all duration-300 md:hidden ${
          mobileMenuOpen
            ? "visible max-h-[430px] opacity-100"
            : "invisible pointer-events-none max-h-0 opacity-0"
        }`}
        id="mobile-primary-menu"
      >
        <ul className="px-8 py-5">
          {HeaderLinks.map((item) => {
            const active = linkIsActive(pathname, item.href);

            return (
              <li className="border-b border-[#414141]/25 last:border-b-0" key={item.href}>
                <Link
                  aria-current={active ? "page" : undefined}
                  className={`block py-3 text-center [font-family:'proxima-n-w01-reg',Arial,sans-serif] text-[16px] tracking-[0.08em] transition-colors hover:text-[#978819] ${
                    active ? "text-[#978819]" : "text-[#292929]"
                  }`}
                  onClick={() => setMobileMenuOpen(false)}
                  to={item.href}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="vb-gold-strip flex h-[32px] items-center justify-center md:h-[134px]">
        <p className="vb-serif px-4 text-center text-[17px] font-bold uppercase leading-none text-white [text-shadow:0_3px_2px_rgba(27,36,79,0.38)] sm:text-[19px] md:text-[38px]">
          YOU READY? LET&apos;S GROW!
          <sup className="ml-0.5 text-[0.62em] align-super">®</sup>
        </p>
      </div>
    </motion.section>
  );
}
