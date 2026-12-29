import {
  Check,
  Eye,
  Image as ImageIcon,
  LogOut,
  MousePointer2,
  Save,
  Send,
  Upload,
  X
} from "lucide-react";
import { Sparkles, Undo2, Redo2, RotateCcw } from "lucide-react";
import { AiAssistant } from "./AiAssistant";
import { studioRequest, type StudioAsset } from "@/lib/studio";
import "@/styles/editor-studio.css";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

import {
  applyEditorDocumentToPage,
  ElementAttributes,
  ElementOverride,
  ElementStyleOverrides,
  getElementSelector,
  loadAdminEditorDocument,
  loadPublishedEditorDocument,
  pageKey,
  publishLocalDocument,
  publishRemoteEditorDocument,
  saveLocalDraftDocument,
  saveRemoteEditorDraft,
  uploadEditorImage,
  VISUAL_EDITOR_MODE_KEY,
  VisualEditorDocument
} from "@/lib/siteEditor";

const ADMIN_AUTH_KEY = "admin_auth";

interface EditorForm {
  alt: string;
  backgroundColor: string;
  backgroundImage: string;
  borderRadius: string;
  color: string;
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  height: string;
  href: string;
  letterSpacing: string;
  lineHeight: string;
  margin: string;
  objectFit: string;
  padding: string;
  text: string;
  textAlign: string;
  width: string;
}

const emptyForm: EditorForm = {
  backgroundImage: "",
  alt: "",
  backgroundColor: "#ffffff",
  borderRadius: "",
  color: "#000000",
  fontFamily: "",
  fontSize: "",
  fontWeight: "400",
  height: "",
  href: "",
  letterSpacing: "",
  lineHeight: "",
  margin: "",
  objectFit: "cover",
  padding: "",
  text: "",
  textAlign: "left",
  width: ""
};

function isAdminSessionActive(): boolean {
  try {
    const value = JSON.parse(sessionStorage.getItem(ADMIN_AUTH_KEY) ?? "null") as {
      authenticated?: boolean;
      lastActive?: number;
    } | null;
    return Boolean(
      value?.authenticated && value.lastActive && Date.now() - value.lastActive < 2 * 60 * 60 * 1000
    );
  } catch {
    return false;
  }
}

function rgbToHex(value: string, fallback: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value;
  const parts = value.match(/[\d.]+/g);
  if (!parts || parts.length < 3) return fallback;
  return `#${parts
    .slice(0, 3)
    .map((part) =>
      Math.max(0, Math.min(255, Number(part)))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function canEditText(element: HTMLElement): boolean {
  return (
    element.childElementCount === 0 &&
    !["IMG", "VIDEO", "INPUT", "TEXTAREA", "SELECT", "SVG", "PATH"].includes(element.tagName)
  );
}

function createForm(element: HTMLElement, override?: ElementOverride): EditorForm {
  const computed = window.getComputedStyle(element);
  const image = element instanceof HTMLImageElement ? element : null;
  const link = element instanceof HTMLAnchorElement ? element : null;
  const styles = override?.styles ?? {};

  return {
    alt: override?.attributes?.alt ?? image?.alt ?? "",
    backgroundImage: styles.backgroundImage ?? computed.backgroundImage,
    backgroundColor: rgbToHex(styles.backgroundColor ?? computed.backgroundColor, "#ffffff"),
    borderRadius: styles.borderRadius ?? computed.borderRadius,
    color: rgbToHex(styles.color ?? computed.color, "#000000"),
    fontFamily: styles.fontFamily ?? computed.fontFamily.replace(/"/g, ""),
    fontSize: (styles.fontSize ?? computed.fontSize).replace("px", ""),
    fontWeight: styles.fontWeight ?? computed.fontWeight,
    height: styles.height ?? element.style.height,
    href: override?.attributes?.href ?? link?.getAttribute("href") ?? "",
    letterSpacing: styles.letterSpacing ?? computed.letterSpacing,
    lineHeight: styles.lineHeight ?? computed.lineHeight,
    margin: styles.margin ?? element.style.margin,
    objectFit: styles.objectFit ?? (image ? computed.objectFit : "cover"),
    padding: styles.padding ?? element.style.padding,
    text: canEditText(element) ? (override?.text ?? element.textContent ?? "") : "",
    textAlign: styles.textAlign ?? computed.textAlign,
    width: styles.width ?? element.style.width
  };
}

function putOverride(
  source: VisualEditorDocument,
  pathname: string,
  selector: string,
  update: Partial<ElementOverride>
): VisualEditorDocument {
  const key = pageKey(pathname);
  const currentPage = source.pages[key] ?? {};
  const current = currentPage[selector] ?? { selector };

  return {
    ...source,
    pages: {
      ...source.pages,
      [key]: {
        ...currentPage,
        [selector]: {
          ...current,
          ...update,
          attributes: update.attributes
            ? { ...current.attributes, ...update.attributes }
            : current.attributes,
          styles: update.styles ? { ...current.styles, ...update.styles } : current.styles
        }
      }
    }
  };
}

function Field({
  label,
  onChange,
  type = "text",
  value
}: {
  label: string;
  onChange: (value: string) => void;
  type?: "color" | "number" | "text" | "url";
  value: string;
}): JSX.Element {
  return (
    <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">
      {label}
      <input
        className="h-10 min-w-0 rounded-md border border-white/15 bg-white/10 px-3 text-[13px] text-white outline-none transition focus:border-amber-400"
        onChange={(event) => onChange(event.target.value)}
        type={type}
        value={value}
      />
    </label>
  );
}

export function VisualSiteEditor(): JSX.Element | null {
  const { pathname } = useLocation();
  const [editorEnabled, setEditorEnabled] = useState(
    () => sessionStorage.getItem(VISUAL_EDITOR_MODE_KEY) === "true" && isAdminSessionActive()
  );
  const [selectMode, setSelectMode] = useState(true);
  const [documentValue, setDocumentValue] = useState<VisualEditorDocument>({
    pages: {},
    version: 1
  });
  const [selected, setSelected] = useState<HTMLElement | null>(null);
  const [selector, setSelector] = useState("");
  const [form, setForm] = useState<EditorForm>(emptyForm);
  const [version, setVersion] = useState(0);
  const [remote, setRemote] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [panel, setPanel] = useState<"edit" | "ai">(() =>
    sessionStorage.getItem("studio_ai_open") === "true" ? "ai" : "edit"
  );
  const [undoStack, setUndoStack] = useState<VisualEditorDocument[]>([]);
  const [redoStack, setRedoStack] = useState<VisualEditorDocument[]>([]);
  const [publishConfirm, setPublishConfirm] = useState(false);
  const [ready, setReady] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectionRect, setSelectionRect] = useState<DOMRect | null>(null);
  const [libraryImages, setLibraryImages] = useState<StudioAsset[]>([]);
  const documentRef = useRef(documentValue);
  const editorLoaded = useRef(false);
  const active = editorEnabled && !pathname.startsWith("/admin");

  useEffect(() => {
    if (!active) return;
    void studioRequest<{ assets: StudioAsset[] }>("/admin/assets")
      .then((result) => setLibraryImages(result.assets))
      .catch(() => {});
  }, [active]);

  documentRef.current = documentValue;

  const pageOverrides = useMemo(
    () => documentValue.pages[pageKey(pathname)] ?? {},
    [documentValue, pathname]
  );

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      try {
        if (active) {
          if (editorLoaded.current) {
            window.requestAnimationFrame(() =>
              applyEditorDocumentToPage(documentRef.current, pathname)
            );
            return;
          }
          setReady(false);
          const loaded = await loadAdminEditorDocument();
          if (cancelled) return;
          setDocumentValue(loaded.document);
          setVersion(loaded.version);
          setRemote(loaded.remote);
          editorLoaded.current = true;
          setReady(true);
          setUndoStack([]);
          setRedoStack([]);
          setDirty(false);
          window.requestAnimationFrame(() => applyEditorDocumentToPage(loaded.document, pathname));
        } else if (!pathname.startsWith("/admin")) {
          const published = await loadPublishedEditorDocument();
          if (cancelled) return;
          setDocumentValue(published);
          window.requestAnimationFrame(() => applyEditorDocumentToPage(published, pathname));
        }
      } catch (error) {
        if (!cancelled) {
          setMessage(error instanceof Error ? error.message : "Could not load website content.");
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [active, pathname]);

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    let frame = 0;
    const apply = (): void => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() =>
        applyEditorDocumentToPage(documentRef.current, pathname)
      );
    };

    const observer = new MutationObserver((mutations) => {
      if (
        mutations.some((mutation) =>
          [...mutation.addedNodes].some(
            (node) => node instanceof HTMLElement && !node.closest("[data-visual-editor-ui]")
          )
        )
      )
        apply();
    });
    const root = document.getElementById("root");
    if (root) observer.observe(root, { childList: true, subtree: true });
    window.addEventListener("visionbuildaz-visual-content-published", apply);
    apply();

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("visionbuildaz-visual-content-published", apply);
    };
  }, [pathname]);

  useEffect(() => {
    setSelected(null);
    setSelector("");
    setSelectionRect(null);
  }, [pathname]);

  useEffect(() => {
    if (!active || !selectMode || working || !ready) return;

    const selectElement = (event: MouseEvent): void => {
      const rawTarget = event.target;
      if (!(rawTarget instanceof HTMLElement)) return;
      if (rawTarget.closest("[data-visual-editor-ui]")) return;

      event.preventDefault();
      event.stopPropagation();

      const target =
        rawTarget.closest<HTMLElement>("img, a, button, h1, h2, h3, h4, h5, h6, p, span, li") ??
        rawTarget;
      const nextSelector = getElementSelector(target);
      setSelected(target);
      setSelector(nextSelector);
      setForm(createForm(target, pageOverrides[nextSelector]));
      setSelectionRect(target.getBoundingClientRect());
      setMessage("");
    };

    document.addEventListener("click", selectElement, true);
    return () => document.removeEventListener("click", selectElement, true);
  }, [active, pageOverrides, selectMode, working, ready]);

  useEffect(() => {
    if (!selected) return;

    const updateRect = (): void => setSelectionRect(selected.getBoundingClientRect());
    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect, true);
    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect, true);
    };
  }, [selected]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function commitChange(next: VisualEditorDocument): void {
    const previous = documentRef.current;
    setUndoStack((stack) => [...stack.slice(-39), previous]);
    setRedoStack([]);
    setDocumentValue(next);
    documentRef.current = next;
    saveLocalDraftDocument(next);
    setDirty(true);
    applyEditorDocumentToPage(next, pathname);
    if (selected) {
      setForm(createForm(selected, next.pages[pageKey(pathname)]?.[selector]));
      setSelectionRect(selected.getBoundingClientRect());
    }
  }

  function travelHistory(direction: "undo" | "redo"): void {
    const previous = documentRef.current;
    const stack = direction === "undo" ? undoStack : redoStack;
    const next = stack[stack.length - 1];
    if (!next) return;
    if (direction === "undo") {
      setUndoStack(stack.slice(0, -1));
      setRedoStack((items) => [...items, previous]);
    } else {
      setRedoStack(stack.slice(0, -1));
      setUndoStack((items) => [...items, previous]);
    }
    setDocumentValue(next);
    documentRef.current = next;
    saveLocalDraftDocument(next);
    setDirty(true);
    applyEditorDocumentToPage(next, pathname);
    if (selected) {
      setForm(createForm(selected, next.pages[pageKey(pathname)]?.[selector]));
      setSelectionRect(selected.getBoundingClientRect());
    }
  }

  function updateDocument(update: Partial<ElementOverride>): void {
    if (!selected || !selector) return;
    const next = putOverride(documentRef.current, pathname, selector, update);
    commitChange(next);
  }

  function updateText(value: string): void {
    if (!selected || !canEditText(selected)) return;
    setForm((current) => ({ ...current, text: value }));
    updateDocument({ text: value });
  }

  function updateStyle(name: keyof ElementStyleOverrides, value: string): void {
    if (!selected) return;
    setForm((current) => ({ ...current, [name]: value }));
    updateDocument({ styles: { [name]: value } });
  }

  function updateAttribute(name: keyof ElementAttributes, value: string): void {
    if (!selected) return;
    setForm((current) => ({ ...current, [name]: value }));
    if (name === "href" && value && !/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(value)) {
      setMessage("Use an https:// link, a /page path, mailto:, tel:, or #anchor.");
      return;
    }
    updateDocument({ attributes: { [name]: value } });
  }

  async function handleImage(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file || !(selected instanceof HTMLImageElement)) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage("Choose an image smaller than 5 MB.");
      return;
    }

    setWorking(true);
    setMessage("Uploading image…");
    try {
      const url = await uploadEditorImage(file, form.alt);
      updateAttribute("src", url);
      setMessage(remote ? "Image uploaded." : "Image saved in this browser draft.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Image upload failed.");
    } finally {
      setWorking(false);
      event.target.value = "";
    }
  }

  async function handleBackgroundImage(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    if (!file || !selected) return;
    if (file.size > 5 * 1024 * 1024) {
      setMessage("Choose an image smaller than 5 MB.");
      return;
    }

    setWorking(true);
    setMessage("Uploading background image…");
    try {
      const url = await uploadEditorImage(file, "");
      updateStyle("backgroundImage", `url("${url.replace(/"/g, "%22")}")`);
      setMessage(remote ? "Background image uploaded." : "Background saved in this browser draft.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Background image upload failed.");
    } finally {
      setWorking(false);
      event.target.value = "";
    }
  }

  async function saveDraft(): Promise<number | null> {
    if (!ready || !remote) {
      setMessage("Connect to the backend before saving a shared draft.");
      return null;
    }
    setWorking(true);
    setMessage("Saving draft…");
    saveLocalDraftDocument(documentValue);

    try {
      const nextVersion = await saveRemoteEditorDraft(documentValue, version);
      setVersion(nextVersion);
      setDirty(false);
      setMessage("Draft saved securely.");
      return nextVersion;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the draft.");
      return null;
    } finally {
      setWorking(false);
    }
  }

  async function publish(): Promise<void> {
    if (!ready || !remote) {
      setMessage("Connect to the backend before publishing.");
      return;
    }
    setPublishConfirm(false);
    setWorking(true);
    setMessage("Publishing…");
    saveLocalDraftDocument(documentValue);

    try {
      let publishVersion = version;
      if (remote) {
        if (dirty || version === 0) {
          publishVersion = await saveRemoteEditorDraft(documentValue, version);
          setVersion(publishVersion);
        }
        await publishRemoteEditorDocument(publishVersion);
      }

      publishLocalDocument(documentValue);
      setDirty(false);
      setMessage(
        remote
          ? "Published. Visitors now see these changes."
          : "Published in this browser only. Connect the backend for public visitors."
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not publish the website.");
    } finally {
      setWorking(false);
    }
  }

  function exitEditor(): void {
    sessionStorage.removeItem(VISUAL_EDITOR_MODE_KEY);
    setEditorEnabled(false);
    window.location.assign("/admin");
  }

  if (!active) return null;

  const selectedIsImage = selected instanceof HTMLImageElement;
  const selectedIsLink = selected instanceof HTMLAnchorElement;
  const textEditable = selected ? canEditText(selected) : false;

  return (
    <>
      {selectionRect ? (
        <div
          className="pointer-events-none fixed z-[2147483638] border-2 border-amber-400 bg-amber-300/10 shadow-[0_0_0_1px_rgba(0,0,0,0.45)]"
          data-visual-editor-ui
          style={{
            height: selectionRect.height,
            left: selectionRect.left,
            top: selectionRect.top,
            width: selectionRect.width
          }}
        />
      ) : null}

      <div
        className="fixed inset-x-0 top-0 z-[2147483640] flex min-h-14 flex-wrap items-center gap-2 border-b border-white/10 bg-[#0b1026] px-3 py-2 text-white shadow-xl"
        data-visual-editor-ui
      >
        <div className="mr-auto flex items-center gap-2">
          <span className="rounded bg-amber-400 px-2 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-[#111832]">
            Website studio
          </span>
          <span className="hidden text-[12px] text-slate-300 sm:inline">
            {pathname} ·{" "}
            {!ready
              ? "Connecting…"
              : remote
                ? dirty
                  ? "Unsaved changes"
                  : "Draft saved"
                : "Not connected"}
          </span>
        </div>
        <button
          aria-label="Undo last change"
          disabled={working || !undoStack.length}
          onClick={() => travelHistory("undo")}
          className="rounded p-2 disabled:opacity-30"
          type="button"
        >
          <Undo2 size={18} />
        </button>
        <button
          aria-label="Redo change"
          disabled={working || !redoStack.length}
          onClick={() => travelHistory("redo")}
          className="rounded p-2 disabled:opacity-30"
          type="button"
        >
          <Redo2 size={18} />
        </button>
        <button
          className={`inline-flex h-9 items-center gap-2 rounded px-3 text-[12px] font-bold transition ${
            selectMode ? "bg-amber-400 text-[#111832]" : "bg-white/10 hover:bg-white/15"
          }`}
          onClick={() => setSelectMode((current) => !current)}
          type="button"
        >
          {selectMode ? <MousePointer2 className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {selectMode ? "Edit mode" : "Browse mode"}
        </button>
        <button
          className="inline-flex h-9 items-center gap-2 rounded bg-white/10 px-3 text-[12px] font-bold hover:bg-white/15 disabled:opacity-50"
          disabled={working || !dirty || !ready || !remote}
          onClick={() => void saveDraft()}
          type="button"
        >
          <Save className="h-4 w-4" />
          Save draft
        </button>
        <button
          className="inline-flex h-9 items-center gap-2 rounded bg-amber-400 px-3 text-[12px] font-black text-[#111832] hover:bg-amber-300 disabled:opacity-50"
          disabled={working || !ready || !remote}
          onClick={() => setPublishConfirm(true)}
          type="button"
        >
          <Send className="h-4 w-4" />
          Publish
        </button>
        <button
          aria-label="Exit visual editor"
          className="inline-flex h-9 items-center gap-2 rounded border border-white/15 px-3 text-[12px] font-bold hover:bg-white/10"
          onClick={exitEditor}
          type="button"
        >
          <LogOut className="h-4 w-4" />
          Exit
        </button>
        <button
          className="rounded border border-white/15 px-3 py-2 text-xs"
          onClick={() => setPanelOpen(!panelOpen)}
        >
          {panelOpen ? "Hide tools" : "Show tools"}
        </button>
      </div>

      <div
        style={{ display: panelOpen && selectMode ? undefined : "none" }}
        className="studio-editor-panel fixed bottom-4 right-4 top-[72px] z-[2147483639] flex w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-white/10 bg-[#111832] text-white shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
        data-visual-editor-ui
      >
        <div className="flex gap-2 border-b border-white/10 p-3">
          <button
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg p-2 text-sm ${panel === "edit" ? "bg-white/15" : ""}`}
            onClick={() => setPanel("edit")}
          >
            <MousePointer2 size={16} />
            Edit
          </button>
          <button
            className={`flex flex-1 items-center justify-center gap-2 rounded-lg p-2 text-sm ${panel === "ai" ? "bg-white/15" : ""}`}
            onClick={() => setPanel("ai")}
          >
            <Sparkles size={16} />
            Ask Gemini
          </button>
        </div>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-400">
              Selected element
            </p>
            <p className="max-w-[260px] truncate text-[12px] text-slate-300">
              {selected ? `<${selected.tagName.toLowerCase()}>` : "Nothing selected"}
            </p>
          </div>
          {selected ? (
            <button
              aria-label="Clear selection"
              className="grid h-8 w-8 place-items-center rounded hover:bg-white/10"
              onClick={() => {
                setSelected(null);
                setSelector("");
                setSelectionRect(null);
              }}
              type="button"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {panel === "ai" ? (
          <AiAssistant
            pathname={pathname}
            selected={selected}
            documentValue={documentValue}
            disabled={!ready || !remote || working}
            onApply={commitChange}
          />
        ) : (
          <div className="flex-1 overflow-y-auto p-4">
            {!selected ? (
              <div className="grid min-h-[260px] place-items-center text-center">
                <div>
                  <MousePointer2 className="mx-auto mb-3 h-8 w-8 text-amber-400" />
                  <p className="font-bold">Click anything on the page</p>
                  <p className="mt-2 text-[13px] leading-5 text-slate-400">
                    Select text, buttons, links, images, or containers to edit their content and
                    style.
                  </p>
                </div>
              </div>
            ) : (
              <fieldset
                disabled={working || !ready || !remote}
                className="grid gap-5 disabled:opacity-50"
              >
                {selected.parentElement?.closest("[data-editor-root]") && !selected.parentElement.hasAttribute("data-editor-root") ? <button className="rounded-md border border-amber-400/50 px-3 py-2 text-left text-xs font-bold text-amber-200" onClick={() => {
                  const parent = selected.parentElement;
                  if (!parent) return;
                  const nextSelector = getElementSelector(parent);
                  setSelected(parent);
                  setSelector(nextSelector);
                  setForm(createForm(parent, pageOverrides[nextSelector]));
                  setSelectionRect(parent.getBoundingClientRect());
                }} type="button">Select parent container (for backgrounds)</button> : null}
                {textEditable ? (
                  <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">
                    Text
                    <textarea
                      className="min-h-24 resize-y rounded-md border border-white/15 bg-white/10 p-3 text-[13px] text-white outline-none focus:border-amber-400"
                      onChange={(event) => updateText(event.target.value)}
                      value={form.text}
                    />
                  </label>
                ) : null}

                {selectedIsImage ? (
                  <div className="grid gap-3 rounded-lg border border-white/10 bg-white/5 p-3">
                    <p className="flex items-center gap-2 text-[12px] font-bold text-amber-300">
                      <ImageIcon className="h-4 w-4" />
                      Image
                    </p>
                    <Field
                      label="Image URL (or paste from the library)"
                      onChange={(value) => {
                        if (/^(https?:\/\/|\/(?!\/))/i.test(value)) updateAttribute("src", value);
                      }}
                      value={selected?.getAttribute("src") ?? ""}
                    />
                    <Field
                      label="Alternative text"
                      onChange={(value) => updateAttribute("alt", value)}
                      value={form.alt}
                    />
                    <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">Choose from image library
                      <select className="h-10 rounded-md border border-white/15 bg-[#0b1026] px-3 text-[13px]" onChange={(event) => { if (event.target.value) updateAttribute("src", event.target.value); event.target.value = ""; }} value=""><option value="">Choose an uploaded image</option>{libraryImages.map((asset) => <option key={asset.id} value={asset.url}>{asset.alt_text || asset.path}</option>)}</select>
                    </label>
                    <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md bg-amber-400 px-3 text-[12px] font-black text-[#111832]">
                      <Upload className="h-4 w-4" />
                      Replace image
                      <input
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        disabled={working}
                        onChange={(event) => void handleImage(event)}
                        type="file"
                      />
                    </label>
                    <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">
                      Image fit
                      <select
                        className="h-10 rounded-md border border-white/15 bg-[#0b1026] px-3 text-[13px]"
                        onChange={(event) => updateStyle("objectFit", event.target.value)}
                        value={form.objectFit}
                      >
                        <option value="cover">Cover</option>
                        <option value="contain">Contain</option>
                        <option value="fill">Fill</option>
                        <option value="none">Original</option>
                      </select>
                    </label>
                  </div>
                ) : null}

                {selectedIsLink ? (
                  <Field
                    label="Link destination"
                    onChange={(value) => updateAttribute("href", value)}
                    type="url"
                    value={form.href}
                  />
                ) : null}

                <div className="grid gap-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-400">
                    Typography
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label="Text color"
                      onChange={(value) => updateStyle("color", value)}
                      type="color"
                      value={form.color}
                    />
                    <Field
                      label="Font size (px)"
                      onChange={(value) => updateStyle("fontSize", value ? `${value}px` : "")}
                      type="number"
                      value={form.fontSize.replace("px", "")}
                    />
                    <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">
                      Font weight
                      <select
                        className="h-10 rounded-md border border-white/15 bg-[#0b1026] px-3 text-[13px]"
                        onChange={(event) => updateStyle("fontWeight", event.target.value)}
                        value={form.fontWeight}
                      >
                        {[300, 400, 500, 600, 700, 800, 900].map((weight) => (
                          <option key={weight} value={weight}>
                            {weight}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">
                      Alignment
                      <select
                        className="h-10 rounded-md border border-white/15 bg-[#0b1026] px-3 text-[13px]"
                        onChange={(event) => updateStyle("textAlign", event.target.value)}
                        value={form.textAlign}
                      >
                        <option value="left">Left</option>
                        <option value="center">Center</option>
                        <option value="right">Right</option>
                        <option value="justify">Justify</option>
                      </select>
                    </label>
                  </div>
                  <details>
                    <summary className="cursor-pointer text-xs text-slate-300">
                      More typography options
                    </summary>
                    <div className="mt-3 grid gap-3">
                      <Field
                        label="Font family"
                        onChange={(value) => updateStyle("fontFamily", value)}
                        value={form.fontFamily}
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <Field
                          label="Line height"
                          onChange={(value) => updateStyle("lineHeight", value)}
                          value={form.lineHeight}
                        />
                        <Field
                          label="Letter spacing"
                          onChange={(value) => updateStyle("letterSpacing", value)}
                          value={form.letterSpacing}
                        />
                      </div>
                    </div>
                  </details>
                </div>

                <details className="grid gap-3">
                  <summary className="mb-3 cursor-pointer text-xs font-bold text-amber-400">
                    Layout & advanced styling
                  </summary>
                  <div className="grid gap-3">
                    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-400">
                      Appearance & spacing
                    </p>
                    {!selectedIsImage ? (
                      <div className="grid grid-cols-2 gap-2">
                        <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md bg-white/10 px-3 text-[12px] font-bold hover:bg-white/15">
                          <Upload className="h-4 w-4" />
                          Background image
                          <input
                            accept="image/png,image/jpeg,image/webp,image/gif"
                            className="hidden"
                            disabled={working}
                            onChange={(event) => void handleBackgroundImage(event)}
                            type="file"
                          />
                        </label>
                        <button
                          className="h-10 rounded-md border border-white/15 px-3 text-[12px] font-bold hover:bg-white/10"
                          onClick={() => updateStyle("backgroundImage", "none")}
                          type="button"
                        >
                          Remove background
                        </button>
                      </div>
                    ) : null}
                    {!selectedIsImage ? <label className="grid gap-1.5 text-[12px] font-semibold text-slate-200">Background from image library
                      <select className="h-10 rounded-md border border-white/15 bg-[#0b1026] px-3 text-[13px]" onChange={(event) => { if (event.target.value) updateStyle("backgroundImage", `url("${event.target.value}")`); event.target.value = ""; }} value=""><option value="">Choose an uploaded image</option>{libraryImages.map((asset) => <option key={asset.id} value={asset.url}>{asset.alt_text || asset.path}</option>)}</select>
                    </label> : null}
                    <div className="grid grid-cols-2 gap-3">
                      <Field
                        label="Background"
                        onChange={(value) => updateStyle("backgroundColor", value)}
                        type="color"
                        value={form.backgroundColor}
                      />
                      <Field
                        label="Corner radius"
                        onChange={(value) => updateStyle("borderRadius", value)}
                        value={form.borderRadius}
                      />
                      <Field
                        label="Width"
                        onChange={(value) => updateStyle("width", value)}
                        value={form.width}
                      />
                      <Field
                        label="Height"
                        onChange={(value) => updateStyle("height", value)}
                        value={form.height}
                      />
                      <Field
                        label="Padding"
                        onChange={(value) => updateStyle("padding", value)}
                        value={form.padding}
                      />
                      <Field
                        label="Margin"
                        onChange={(value) => updateStyle("margin", value)}
                        value={form.margin}
                      />
                    </div>
                  </div>
                </details>
                <button
                  className="flex items-center gap-2 rounded-lg border border-white/15 p-3 text-xs"
                  disabled={!pageOverrides[selector]}
                  onClick={() => {
                    const next = structuredClone(documentValue);
                    delete next.pages[pageKey(pathname)][selector];
                    commitChange(next);
                  }}
                >
                  <RotateCcw size={15} />
                  Reset this element
                </button>
              </fieldset>
            )}
          </div>
        )}

        <div className="border-t border-white/10 px-4 py-3">
          <p role="status" className="flex min-h-5 items-center gap-2 text-[12px] text-slate-300">
            {working ? (
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-400 border-t-transparent" />
            ) : message ? (
              <Check className="h-4 w-4 shrink-0 text-amber-400" />
            ) : null}
            {message ||
              (!ready
                ? "Connecting to your draft…"
                : dirty
                  ? "Unsaved changes"
                  : remote
                    ? "Draft is up to date"
                    : "Backend connection required")}
          </p>
        </div>
      </div>
      {publishConfirm && (
        <div
          data-visual-editor-ui
          className="fixed inset-0 z-[2147483641] grid place-items-center bg-black/60 p-5"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="publish-title"
            className="max-w-md rounded-2xl bg-white p-7 text-slate-900 shadow-xl"
          >
            <h2 id="publish-title" className="text-xl font-bold">
              Ready to go live?
            </h2>
            <p className="my-4 text-sm text-slate-600">
              This publishes the entire website draft, including changes on other pages. Visitors
              will see the update when they reload.
            </p>
            <div className="flex justify-end gap-3">
              <button
                className="rounded-lg border px-4 py-2"
                autoFocus
                onClick={() => setPublishConfirm(false)}
              >
                Keep editing
              </button>
              <button
                className="rounded-lg bg-emerald-900 px-4 py-2 text-white"
                disabled={working}
                onClick={() => void publish()}
              >
                Publish website
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
