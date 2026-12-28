export interface ExtraSection {
  id: string;
  page: string;
  kind: "text" | "image" | "video";
  title: string;
  body: string;
  mediaUrl: string;
  visible: boolean;
}

export interface SitePopup {
  enabled: boolean;
  title: string;
  body: string;
  buttonText: string;
  buttonUrl: string;
}

export interface SiteExtras {
  version: 1;
  sections: ExtraSection[];
  popup: SitePopup;
}

export const EMPTY_EXTRAS: SiteExtras = {
  version: 1,
  sections: [],
  popup: { enabled: false, title: "", body: "", buttonText: "", buttonUrl: "" }
};

export function youtubeId(value: string): string | null {
  const input = value.trim();
  if (/^[\w-]{11}$/.test(input)) return input;
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, "").toLowerCase();
    const id = host === "youtu.be" ? url.pathname.slice(1).split("/")[0]
      : ["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)
        ? url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1]
        : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch { return null; }
}

export function safeUrl(value: string, local = false): boolean {
  if (!value || /[\s\u0000-\u001f]/.test(value)) return false;
  if (local && value.startsWith("/") && !value.startsWith("//")) return true;
  try { const url = new URL(value); return url.protocol === "https:"; } catch { return false; }
}

export function isSiteExtras(value: unknown): value is SiteExtras {
  if (!value || typeof value !== "object") return false;
  const data = value as Partial<SiteExtras>;
  return data.version === 1 && Array.isArray(data.sections) && data.sections.length <= 30 &&
    data.sections.every((item) => item && typeof item.id === "string" && typeof item.page === "string" &&
      ["text", "image", "video"].includes(item.kind) && typeof item.title === "string" &&
      typeof item.body === "string" && typeof item.mediaUrl === "string" && typeof item.visible === "boolean") &&
    Boolean(data.popup && typeof data.popup.enabled === "boolean" && typeof data.popup.title === "string" &&
      typeof data.popup.body === "string" && typeof data.popup.buttonText === "string" && typeof data.popup.buttonUrl === "string");
}
