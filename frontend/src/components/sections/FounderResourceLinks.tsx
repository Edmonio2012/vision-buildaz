interface FounderResourceLinksProps {
  className?: string;
}

const speakerSheetUrl =
  "https://www.visionbuildaz.com/_files/ugd/7fb596_b7ba1f1b57fd49b3a732819124d5f4b7.pdf";

const linkTreeUrl = "https://linktr.ee/visionbuildaz";

export function FounderResourceLinks({ className = "" }: FounderResourceLinksProps): JSX.Element {
  return (
    <div
      className={`mx-auto flex w-full max-w-[980px] flex-col items-center gap-[10px] lg:ml-auto lg:mr-auto lg:w-[980px] lg:flex-row lg:items-start lg:gap-[128px] lg:pl-[104px] ${className}`}
    >
      <a
        className="flex h-[42px] w-[280px] shrink-0 items-center justify-center whitespace-nowrap rounded-[60px] bg-[#e6c214] px-0 text-center [font-family:'Playfair_Display',serif] text-[16px] font-bold tracking-[0.8px] text-[#414141] [transition:all_0.2s_ease] hover:bg-[#689ade] hover:text-white focus-visible:bg-[#689ade] focus-visible:text-white focus-visible:outline-none lg:h-[76px] lg:w-[326px]"
        href={speakerSheetUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        <span className="block min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap lg:max-w-none">
          Download WD Brown&apos;s Speaker Sheet
        </span>
      </a>

      <a
        className="flex h-[42px] w-[240px] shrink-0 items-center justify-center whitespace-nowrap rounded-[60px] bg-[#e6c214] px-0 text-center [font-family:'Playfair_Display',serif] text-[16px] font-bold tracking-[0.8px] text-[#414141] [transition:all_0.2s_ease] hover:bg-[#689ade] hover:text-white focus-visible:bg-[#689ade] focus-visible:text-white focus-visible:outline-none lg:h-[76px] lg:w-[326px]"
        href={linkTreeUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        Visit WD Brown&apos;s LinkTree
      </a>
    </div>
  );
}
