import { getAdminAccessToken, clearAdminAccessToken } from "./siteEditor";

export const SITE_PAGES = [
  {
    path: "/",
    title: "Home",
    description: "Your first impression. Make it count.",
    category: "Main website"
  },
  {
    path: "/about",
    title: "About us",
    description: "The story behind Vision Buildaz.",
    category: "Main website"
  },
  {
    path: "/wdbrown",
    title: "Our founder",
    description: "Introduce the person behind the vision.",
    category: "Main website"
  },
  {
    path: "/projects",
    title: "Projects",
    description: "Showcase your work and impact.",
    category: "Main website"
  },
  {
    path: "/contact",
    title: "Contact",
    description: "Help visitors get in touch.",
    category: "Main website"
  },
  {
    path: "/book-online",
    title: "Services & booking",
    description: "Turn interest into a conversation.",
    category: "Main website"
  },
  {
    path: "/mindset",
    title: "Mindset",
    description: "Ideas that move people forward.",
    category: "Learning"
  },
  {
    path: "/youreadyletsgrowdigital",
    title: "You Ready? Let’s Grow!",
    description: "Your learning community.",
    category: "Learning"
  },
  {
    path: "/digital-classroom",
    title: "Digital classroom",
    description: "The gateway to your courses.",
    category: "Learning"
  }
];

export class StudioError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}
export async function studioRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const base = String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
  if (!base) throw new StudioError("Add the backend URL to connect your website.", 503);
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${getAdminAccessToken()}`,
        ...options.headers
      }
    });
  } catch {
    throw new StudioError("Cannot reach the backend. Check that it is running and try again.", 503);
  }
  if (!response.ok) {
    if (response.status === 401) clearAdminAccessToken();
    const body = await response.json().catch(() => ({}));
    throw new StudioError(
      Array.isArray(body.message)
        ? body.message.join(" ")
        : body.message || "The request failed. Please try again.",
      response.status
    );
  }
  return response.json() as Promise<T>;
}

export interface StudioDocument {
  draft_version: number;
  published_version: number | null;
  updated_at: string;
  published_at: string | null;
  draft: { pages?: Record<string, unknown> };
}
export interface StudioAsset {
  id: string;
  url: string;
  path: string;
  alt_text: string | null;
  size_bytes: number;
  created_at: string;
}
export interface StudioRevision {
  id: string;
  version: number;
  state: string;
  note: string;
  created_at: string;
}
