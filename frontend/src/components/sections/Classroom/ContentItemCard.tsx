import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Globe2,
  NotebookText,
  Play
} from "lucide-react";
import { type RefObject, useEffect, useRef, useState } from "react";

import type { ContentItem } from "@/data/courses";
import { incrementCount, sanitizeHtml, STORAGE_KEYS } from "@/lib/adminData";

interface ContentItemCardProps {
  item: ContentItem;
  isComplete: boolean;
  onToggle: () => void;
}

function getDomain(url?: string): string {
  if (!url) return "visionbuildaz.com";

  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const typeLabel: Record<ContentItem["type"], string> = {
  link: "Link",
  pdf: "PDF",
  text: "Note",
  video: "Video"
};

function trackOpen(itemId: string): void {
  incrementCount(STORAGE_KEYS.itemOpens, itemId);
}

function useItemTimeTracker(itemId: string): RefObject<HTMLElement> {
  const ref = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => setIsVisible(entry.isIntersecting), {
      threshold: 0.6
    });
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || document.visibilityState !== "visible") return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") incrementCount(STORAGE_KEYS.timeSpent, itemId);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isVisible, itemId]);

  return ref;
}

export function ContentItemCard({ item, isComplete, onToggle }: ContentItemCardProps): JSX.Element {
  const trackerRef = useItemTimeTracker(item.id);

  if (item.type === "video") {
    return (
      <article
        ref={trackerRef}
        className="group grid gap-5 border border-[#c8c4ba] bg-white p-4 transition-colors duration-300 hover:border-[#ae8516] md:grid-cols-[220px_1fr]"
      >
        <a
          className="relative flex min-h-[140px] items-center justify-center overflow-hidden bg-[#1b244f] bg-[url('/images/assets/books-promo-bg.jpg')] bg-cover bg-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
          href={item.url}
          onClick={() => trackOpen(item.id)}
          rel="noreferrer noopener"
          target="_blank"
        >
          <div className="absolute inset-0 bg-[#1b244f]/68" />
          <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[#ffd45a] text-[#1b244f] transition-transform group-hover:scale-105">
            <Play className="h-7 w-7 fill-current" aria-hidden="true" />
          </span>
        </a>

        <div className="flex min-w-0 flex-col justify-between gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="bg-[#ffd45a] px-3 py-1 [font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.14em] text-[#1b244f]">
                {item.duration ?? typeLabel[item.type]}
              </span>
              {isComplete ? (
                <span className="flex items-center gap-1 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.08em] text-[#ae8516]">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Watched
                </span>
              ) : null}
            </div>
            <h4 className="break-words [font-family:'Trirong',Georgia,serif] text-[22px] font-bold leading-tight text-[#1b244f]">
              {item.title}
            </h4>
            <p className="[font-family:'Poppins',Arial,sans-serif] text-[13px] leading-[1.7] text-[#414141]">
              {item.description}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <a
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-[5px] bg-[#1b244f] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.14em] text-white transition-colors hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
              href={item.url}
              onClick={() => trackOpen(item.id)}
              rel="noreferrer noopener"
              target="_blank"
            >
              Watch
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            <button
              className="flex min-h-[44px] items-center justify-center rounded-[5px] bg-[#ffd45a] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.1em] text-[#1b244f] transition-colors hover:bg-[#ffe18c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
              onClick={onToggle}
              type="button"
            >
              {isComplete ? "Mark Incomplete" : "Mark as Complete"}
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (item.type === "pdf") {
    return (
      <article
        ref={trackerRef}
        className="flex flex-col gap-5 border border-[#c8c4ba] bg-white p-5 transition-colors duration-300 hover:border-[#ae8516]"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center bg-[#1b244f] text-[#ffd45a]">
              <FileText className="h-7 w-7" aria-hidden="true" />
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-3">
                <span className="bg-[#ffd45a] px-3 py-1 [font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.14em] text-[#1b244f]">
                  {item.fileSize ?? "PDF"}
                </span>
                {isComplete ? (
                  <span className="flex items-center gap-1 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.08em] text-[#ae8516]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Read
                  </span>
                ) : null}
              </div>
              <h4 className="break-words [font-family:'Trirong',Georgia,serif] text-[22px] font-bold leading-tight text-[#1b244f]">
                {item.title}
              </h4>
              <p className="[font-family:'Poppins',Arial,sans-serif] text-[13px] leading-[1.7] text-[#414141]">
                {item.description}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-[5px] bg-[#1b244f] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.14em] text-white transition-colors hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            href={item.url}
            onClick={() => trackOpen(item.id)}
            rel="noreferrer noopener"
            target="_blank"
          >
            Preview
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-[5px] bg-[#ffd45a] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.1em] text-[#1b244f] transition-colors hover:bg-[#ffe18c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            href={item.url}
            onClick={() => trackOpen(item.id)}
            rel="noreferrer noopener"
            target="_blank"
          >
            Download
            <Download className="h-4 w-4" aria-hidden="true" />
          </a>
          <button
            className="flex min-h-[44px] items-center justify-center border border-[#c8c4ba] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.08em] text-[#414141] transition-colors hover:border-[#ae8516] hover:text-[#ae8516] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            onClick={onToggle}
            type="button"
          >
            {isComplete ? "Mark Unread" : "Mark as Complete"}
          </button>
        </div>
      </article>
    );
  }

  if (item.type === "link") {
    return (
      <article
        ref={trackerRef}
        className="flex flex-col gap-5 border border-[#c8c4ba] bg-white p-5 transition-colors duration-300 hover:border-[#ae8516]"
      >
        <div className="flex gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center bg-[#1b244f] text-[#ffd45a]">
            <Globe2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="[font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.08em] text-[#ae8516]">
              {getDomain(item.url)}
            </span>
            <h4 className="break-words [font-family:'Trirong',Georgia,serif] text-[22px] font-bold leading-tight text-[#1b244f]">
              {item.title}
            </h4>
            <p className="[font-family:'Poppins',Arial,sans-serif] text-[13px] leading-[1.7] text-[#414141]">
              {item.description}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <a
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-[5px] bg-[#1b244f] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.14em] text-white transition-colors hover:bg-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            href={item.url}
            onClick={() => trackOpen(item.id)}
            rel="noreferrer noopener"
            target="_blank"
          >
            Open
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <button
            className="flex min-h-[44px] items-center justify-center rounded-[5px] bg-[#ffd45a] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.1em] text-[#1b244f] transition-colors hover:bg-[#ffe18c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
            onClick={onToggle}
            type="button"
          >
            {isComplete ? "Mark Incomplete" : "Mark as Complete"}
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      ref={trackerRef}
      className="flex flex-col gap-4 border border-[#c8c4ba] border-l-[#ffd45a] border-l-[5px] bg-white p-5"
    >
      <div className="flex items-center gap-3 text-[#ae8516]">
        <NotebookText className="h-6 w-6" aria-hidden="true" />
        <span className="[font-family:'Poppins',Arial,sans-serif] text-[10px] font-medium uppercase tracking-[0.18em]">
          Note
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <h4 className="[font-family:'Trirong',Georgia,serif] text-[22px] font-bold leading-tight text-[#1b244f]">
          {item.title}
        </h4>
        <div
          className="[font-family:'Poppins',Arial,sans-serif] text-[14px] leading-[1.8] text-[#414141] [&_a]:text-[#ae8516] [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:border-[#ffd45a] [&_blockquote]:pl-4 [&_h2]:font-['Trirong',Georgia,serif] [&_h2]:text-[22px] [&_h2]:font-bold [&_h2]:text-[#1b244f] [&_h3]:font-['Trirong',Georgia,serif] [&_h3]:text-[19px] [&_h3]:font-bold [&_h3]:text-[#1b244f] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{
            __html: sanitizeHtml(item.content ?? item.description ?? "")
          }}
        />
      </div>
      <button
        className="flex min-h-[44px] w-fit items-center justify-center rounded-[5px] bg-[#ffd45a] px-4 [font-family:'Poppins',Arial,sans-serif] text-[11px] font-medium uppercase tracking-[0.1em] text-[#1b244f] transition-colors hover:bg-[#ffe18c] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b244f]"
        onClick={onToggle}
        type="button"
      >
        {isComplete ? "Mark Unread" : "Mark as Complete"}
      </button>
    </article>
  );
}
