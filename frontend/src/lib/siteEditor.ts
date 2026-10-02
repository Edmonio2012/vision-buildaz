export const VISUAL_EDITOR_SLUG = "full-site";
export const VISUAL_EDITOR_MODE_KEY = "visionbuildaz_visual_editor_mode";
export const ADMIN_ACCESS_TOKEN_KEY = "visionbuildaz_admin_access_token";

const LOCAL_DRAFT_KEY = "visionbuildaz_visual_editor_draft";
const LOCAL_PUBLISHED_KEY = "visionbuildaz_visual_editor_published";

export interface ElementAttributes {
  alt?: string;
  href?: string;
  src?: string;
}

export interface ElementStyleOverrides {
  backgroundColor?: string;
  borderRadius?: string;
  color?: string;
  backgroundImage?: string;
  fontFamily?: string;
  fontSize?: string;
  fontWeight?: string;
  height?: string;
  letterSpacing?: string;
  lineHeight?: string;
  margin?: string;
  objectFit?: string;
  padding?: string;
  textAlign?: string;
  width?: string;
}

export interface ElementOverride {
  attributes?: ElementAttributes;
  selector: string;
  styles?: ElementStyleOverrides;
  text?: string;
}

export interface VisualEditorDocument {
  pages: Record<string, Record<string, ElementOverride>>;
  version: 1;
}

export interface LoadedEditorDocument {
  document: VisualEditorDocument;
  remote: boolean;
  version: number;
}

interface CmsDocumentRecord {
  draft?: unknown;
  draft_version?: number;
  published?: unknown;
  published_version?: number;
}

const emptyEditorDocument = (): VisualEditorDocument => ({ pages: {}, version: 1 });

function normalizePath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
}

function isEditorDocument(value: unknown): value is VisualEditorDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const document = value as Partial<VisualEditorDocument>;
  return document.version === 1 && Boolean(document.pages) && typeof document.pages === "object";
}

function readLocalDocument(key: string): VisualEditorDocument | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? "null") as unknown;
    return isEditorDocument(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function apiBaseUrl(): string {
  return String(import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
}

function supabasePublishableKey(): string {
  return String(
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? ""
  );
}

function adminToken(): string {
  return sessionStorage.getItem(ADMIN_ACCESS_TOKEN_KEY) ?? "";
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string | string[] };
    if (Array.isArray(body.message)) return body.message.join(" ");
    return body.message || fallback;
  } catch {
    return fallback;
  }
}

export function hasRemoteCms(): boolean {
  return Boolean(apiBaseUrl());
}

export function hasSupabaseAdminAuth(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && supabasePublishableKey() && import.meta.env.VITE_API_URL
  );
}

export function getAdminAccessToken(): string {
  return adminToken();
}

export function clearAdminAccessToken(): void {
  sessionStorage.removeItem(ADMIN_ACCESS_TOKEN_KEY);
}

export async function signInAdminWithSupabase(email: string, password: string): Promise<void> {
  const supabaseUrl = String(import.meta.env.VITE_SUPABASE_URL ?? "").replace(/\/+$/, "");
  const publishableKey = supabasePublishableKey();
  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    body: JSON.stringify({ email, password }),
    headers: {
      apikey: publishableKey,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) throw new Error(await readError(response, "Could not sign in."));
  const body = (await response.json()) as { access_token?: string };
  if (!body.access_token) throw new Error("Supabase did not return an access token.");

  sessionStorage.setItem(ADMIN_ACCESS_TOKEN_KEY, body.access_token);
  const authorization = { Authorization: `Bearer ${body.access_token}` };
  const verification = await fetch(`${apiBaseUrl()}/admin/site/${VISUAL_EDITOR_SLUG}`, {
    headers: authorization
  });

  if (!verification.ok && verification.status !== 404) {
    clearAdminAccessToken();
    throw new Error(
      await readError(
        verification,
        "Could not verify administrator access. Check your backend connection."
      )
    );
  }
}

export function getLocalDraftDocument(): VisualEditorDocument {
  return (
    readLocalDocument(LOCAL_DRAFT_KEY) ??
    readLocalDocument(LOCAL_PUBLISHED_KEY) ??
    emptyEditorDocument()
  );
}

export function saveLocalDraftDocument(document: VisualEditorDocument): void {
  localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(document));
}

export function publishLocalDocument(document: VisualEditorDocument): void {
  localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(document));
  localStorage.setItem(LOCAL_PUBLISHED_KEY, JSON.stringify(document));
  window.dispatchEvent(new CustomEvent("visionbuildaz-visual-content-published"));
}

export async function loadPublishedEditorDocument(): Promise<VisualEditorDocument> {
  const local = readLocalDocument(LOCAL_PUBLISHED_KEY) ?? emptyEditorDocument();
  if (!hasRemoteCms()) return local;

  try {
    const response = await fetch(`${apiBaseUrl()}/site/${VISUAL_EDITOR_SLUG}`);
    if (!response.ok) return local;
    const body = (await response.json()) as { document?: { published?: unknown } };
    return isEditorDocument(body.document?.published) ? body.document.published : local;
  } catch {
    return local;
  }
}

export async function loadAdminEditorDocument(): Promise<LoadedEditorDocument> {
  const local = getLocalDraftDocument();
  if (!hasRemoteCms() || !adminToken()) {
    return { document: local, remote: false, version: 0 };
  }

  const response = await fetch(`${apiBaseUrl()}/admin/site/${VISUAL_EDITOR_SLUG}`, {
    headers: { Authorization: `Bearer ${adminToken()}` }
  });

  if (response.status === 404) return { document: local, remote: true, version: 0 };
  if (!response.ok) throw new Error(await readError(response, "Could not load the website draft."));

  const body = (await response.json()) as { document?: CmsDocumentRecord };
  const record = body.document;
  return {
    document: isEditorDocument(record?.draft) ? record.draft : local,
    remote: true,
    version: record?.draft_version ?? 0
  };
}

export async function saveRemoteEditorDraft(
  document: VisualEditorDocument,
  expectedVersion: number
): Promise<number> {
  if (!hasRemoteCms() || !adminToken())
    throw new Error("The backend admin session is not connected.");

  const response = await fetch(`${apiBaseUrl()}/admin/site/${VISUAL_EDITOR_SLUG}`, {
    body: JSON.stringify({
      draft: document,
      expectedVersion,
      note: "Visual editor save",
      title: "Full website visual editor"
    }),
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      "Content-Type": "application/json"
    },
    method: "PUT"
  });

  if (!response.ok) throw new Error(await readError(response, "Could not save the website draft."));
  const body = (await response.json()) as { document?: CmsDocumentRecord };
  return body.document?.draft_version ?? expectedVersion + 1;
}

export async function publishRemoteEditorDocument(expectedVersion: number): Promise<void> {
  if (!hasRemoteCms() || !adminToken())
    throw new Error("The backend admin session is not connected.");

  const response = await fetch(`${apiBaseUrl()}/admin/site/${VISUAL_EDITOR_SLUG}/publish`, {
    body: JSON.stringify({ expectedVersion }),
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) throw new Error(await readError(response, "Could not publish the website."));
}

export async function uploadEditorImage(file: File, altText: string): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.readAsDataURL(file);
  });

  if (!hasRemoteCms() || !adminToken()) return dataUrl;

  const response = await fetch(`${apiBaseUrl()}/admin/assets`, {
    body: JSON.stringify({ altText, dataUrl, filename: file.name }),
    headers: {
      Authorization: `Bearer ${adminToken()}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });

  if (!response.ok) throw new Error(await readError(response, "Could not upload this image."));
  const body = (await response.json()) as { asset?: { url?: string } };
  if (!body.asset?.url) throw new Error("The image upload did not return a URL.");
  return body.asset.url;
}

function escapeIdentifier(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") return CSS.escape(value);
  return value.replace(/[^a-zA-Z0-9_-]/g, (character) => `\\${character}`);
}

export function getElementSelector(element: HTMLElement): string {
  const explicitKey = element.getAttribute("data-editor-key");
  if (explicitKey) return `[data-editor-key="${explicitKey.replace(/"/g, '\\"')}"]`;

  if (element.id && document.querySelectorAll(`#${escapeIdentifier(element.id)}`).length === 1) {
    return `#${escapeIdentifier(element.id)}`;
  }

  const parts: string[] = [];
  let current: HTMLElement | null = element;

  while (current) {
    if (current.hasAttribute("data-editor-root")) {
      parts.unshift("[data-editor-root]");
      break;
    }

    if (current.id === "root") {
      parts.unshift("#root");
      break;
    }

    let segment = current.tagName.toLowerCase();
    const parent: HTMLElement | null = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (sibling) => sibling.tagName === current?.tagName
      );
      if (siblings.length > 1) {
        segment += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      }
    }
    parts.unshift(segment);
    current = parent;
  }

  return parts.join(" > ");
}

const originalElements = new Map<
  HTMLElement,
  { text: string; style: string | null; attributes: Record<string, string | null> }
>();

export function applyEditorDocumentToPage(
  documentValue: VisualEditorDocument,
  pathname: string
): void {
  // Restore the original DOM before applying a new snapshot, so undo and reset
  // remove old values as well as adding new ones. Discard detached route nodes.
  for (const [element, original] of originalElements) {
    if (!element.isConnected) {
      originalElements.delete(element);
      continue;
    }
    if (element.childElementCount === 0 && element.textContent !== original.text)
      element.textContent = original.text;
    if (original.style === null) element.removeAttribute("style");
    else element.setAttribute("style", original.style);
    for (const [name, value] of Object.entries(original.attributes)) {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    }
  }
  const page = documentValue.pages[normalizePath(pathname)] ?? {};

  Object.values(page).forEach((override) => {
    let element: HTMLElement | null = null;
    try {
      element = document.querySelector<HTMLElement>(override.selector);
    } catch {
      return;
    }
    if (!element || element.closest("[data-visual-editor-ui]")) return;
    if (!originalElements.has(element))
      originalElements.set(element, {
        text: element.textContent ?? "",
        style: element.getAttribute("style"),
        attributes: Object.fromEntries(
          ["src", "alt", "href"].map((name) => [name, element!.getAttribute(name)])
        )
      });

    if (
      override.text !== undefined &&
      element.childElementCount === 0 &&
      element.textContent !== override.text
    ) {
      element.textContent = override.text;
    }

    if (override.attributes?.src && element instanceof HTMLImageElement) {
      element.src = override.attributes.src;
    }
    if (override.attributes?.alt !== undefined && element instanceof HTMLImageElement) {
      element.alt = override.attributes.alt;
    }
    if (override.attributes?.href !== undefined && element instanceof HTMLAnchorElement) {
      element.href = override.attributes.href;
    }

    if (override.styles) Object.assign(element.style, override.styles);
  });
}

export function pageKey(pathname: string): string {
  return normalizePath(pathname);
}
