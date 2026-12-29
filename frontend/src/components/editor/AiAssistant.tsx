import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Sparkles, Wand2, X } from "lucide-react";
import {
  getElementSelector,
  pageKey,
  type ElementStyleOverrides,
  type VisualEditorDocument
} from "@/lib/siteEditor";
import { studioRequest } from "@/lib/studio";

interface ContextElement {
  id: string;
  tag: string;
  text: string;
  appearance: string;
  textEditable: boolean;
}
interface Proposal {
  summary: string;
  changes: { id: string; property: string; value: string; reason: string }[];
}
const properties = [
  "color",
  "backgroundColor",
  "fontSize",
  "fontWeight",
  "fontFamily",
  "textAlign",
  "lineHeight",
  "letterSpacing",
  "borderRadius",
  "padding",
  "margin",
  "width",
  "height"
] as const;
const presets = [
  "Make the wording warmer",
  "Fix spelling and grammar",
  "Make this more concise",
  "Give this a premium feel",
  "Improve readability",
  "Use a calm green palette"
];

export function AiAssistant({
  pathname,
  selected,
  documentValue,
  disabled,
  onApply
}: {
  pathname: string;
  selected: HTMLElement | null;
  documentValue: VisualEditorDocument;
  disabled: boolean;
  onApply: (value: VisualEditorDocument) => void;
}): JSX.Element {
  const [prompt, setPrompt] = useState("");
  const [scope, setScope] = useState<"selected" | "block" | "page">("selected");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ configured: boolean; model: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [enabled, setEnabled] = useState<number[]>([]);
  const targets = useRef(
    new Map<string, { element: HTMLElement; selector: string; before: Record<string, string> }>()
  );
  const snapshot = useRef("");
  const requestId = useRef(0);
  const [context, setContext] = useState<ContextElement[]>([]);
  useEffect(() => {
    let active = true;
    void studioRequest<{ configured: boolean; model: string }>("/admin/ai/status")
      .then((value) => {
        if (active) setStatus(value);
      })
      .catch((err) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
      requestId.current++;
    };
  }, []);
  useEffect(() => {
    requestId.current++;
    setProposal(null);
    setContext([]);
    setConsent(false);
    setBusy(false);
  }, [pathname, scope, selected]);

  function collect(): ContextElement[] {
    const root = document.querySelector("[data-editor-root]");
    const visible = (element: HTMLElement): boolean =>
      element.getBoundingClientRect().width > 0 && !element.closest("[data-visual-editor-ui],form");
    const textSelector = "h1,h2,h3,h4,p,li,a,button";
    const spread = (items: HTMLElement[], limit: number): HTMLElement[] =>
      items.length <= limit ? items : Array.from({ length: limit }, (_, index) =>
        items[Math.floor(index * (items.length - 1) / (limit - 1))]);
    let elements: HTMLElement[] = [];
    if (scope === "selected") elements = selected ? [selected] : [];
    if (scope === "block" && selected && root?.contains(selected)) {
      const block = selected.closest<HTMLElement>("article,section,[data-editor-block]") || selected.parentElement || selected;
      elements = [block, ...spread(Array.from(block.querySelectorAll<HTMLElement>(textSelector)).filter(visible), 39)];
    }
    if (scope === "page") {
      const blocks = spread(Array.from(root?.querySelectorAll<HTMLElement>("main,section,article") ?? []).filter(visible), 12);
      const leaves = spread(Array.from(root?.querySelectorAll<HTMLElement>(textSelector) ?? []).filter(visible), 28);
      elements = [...blocks, ...leaves];
    }
    elements = Array.from(new Set(elements)).slice(0, 40);
    targets.current.clear();
    return elements
      .filter(
        (element) =>
          !element.closest("[data-visual-editor-ui],form") &&
          !["INPUT", "TEXTAREA", "SELECT", "SCRIPT", "STYLE"].includes(element.tagName)
      )
      .map((element, index) => {
        const id = `element-${index}`;
        const computed = getComputedStyle(element);
        const before = Object.fromEntries(
          properties.map((property) => [property, computed[property]])
        );
        before.text = element.textContent?.slice(0, 3000) ?? "";
        targets.current.set(id, { element, selector: getElementSelector(element), before });
        return {
          id,
          tag: element.tagName.toLowerCase(),
          text: before.text,
          appearance: JSON.stringify(before).slice(0, 2000),
          textEditable:
            element.childElementCount === 0 &&
            !["IMG", "VIDEO", "SVG", "PATH"].includes(element.tagName)
        };
      });
  }
  function prepare() {
    snapshot.current = JSON.stringify(documentValue);
    setContext(collect());
    setProposal(null);
    setConsent(false);
    setError("");
  }
  async function generate() {
    if (!consent || !context.length) return;
    if (snapshot.current !== JSON.stringify(documentValue)) {
      setError("Your draft changed. Review the content again before sharing.");
      return;
    }
    const id = ++requestId.current;
    setBusy(true);
    setError("");
    setNotice("");
    setProposal(null);
    snapshot.current = JSON.stringify(documentValue);
    try {
      const result = await studioRequest<Proposal>("/admin/ai/suggest", {
        method: "POST",
        body: JSON.stringify({
          prompt,
          page: pathname,
          elements: context,
          consentToSendToGemini: true
        })
      });
      if (requestId.current !== id) return;
      setProposal(result);
      setEnabled(result.changes.map((_, index) => index));
    } catch (err) {
      if (requestId.current === id)
        setError(err instanceof Error ? err.message : "Could not generate suggestions.");
    } finally {
      if (requestId.current === id) {
        setBusy(false);
        setConsent(false);
      }
    }
  }
  function apply() {
    if (!proposal || snapshot.current !== JSON.stringify(documentValue)) {
      setError("Your draft changed. Generate a fresh suggestion before applying it.");
      return;
    }
    const next = structuredClone(documentValue);
    const page = (next.pages[pageKey(pathname)] ??= {});
    for (const [index, change] of proposal.changes.entries()) {
      if (!enabled.includes(index)) continue;
      const target = targets.current.get(change.id);
      if (!target?.element.isConnected) {
        setError("The page changed. Generate a fresh proposal.");
        return;
      }
      const override = page[target.selector] ?? { selector: target.selector };
      if (change.property === "text") override.text = change.value;
      else if ((properties as readonly string[]).includes(change.property))
        override.styles = {
          ...override.styles,
          [change.property]: change.value
        } as ElementStyleOverrides;
      page[target.selector] = override;
    }
    onApply(next);
    setProposal(null);
    setNotice(
      "Applied to your draft. Preview the page, then save or publish. You can also undo this change."
    );
  }
  return (
    <div className="flex-1 overflow-y-auto p-4 text-sm">
      <div className="mb-5 rounded-xl border border-white/10 bg-gradient-to-br from-violet-500/15 to-emerald-300/10 p-4">
        <Sparkles className="mb-3 text-violet-200" />
        <h3 className="font-semibold">A fresh perspective, on demand.</h3>
        <p className="mt-2 text-xs leading-5 text-slate-300">
          Rewrite a headline, refine your colors, or give your page a new feel.
        </p>
        <span className="mt-3 block text-[10px] text-slate-400">
          {status?.configured ? `Connected · ${status.model}` : "Gemini key not connected yet"}
        </span>
      </div>
      {!status?.configured && (
        <p className="mb-4 rounded-lg border border-amber-300/20 p-3 text-xs leading-5 text-amber-100">
          Add GEMINI_API_KEY to backend/.env and restart the backend to activate your assistant.
        </p>
      )}
      <label className="mb-3 grid gap-2 text-xs">
        What would you like to work on?
        <select
          className="rounded-lg border border-white/20 bg-[#20322b] p-3 text-white"
          value={scope}
          onChange={(e) => setScope(e.target.value as typeof scope)}
        >
          <option value="selected">Selected element</option>
          <option value="block">This section or block</option>
          <option value="page">This page (up to 40 elements)</option>
        </select>
      </label>
      <div className="mb-4 flex flex-wrap gap-2">
        {presets.map((preset) => (
          <button
            disabled={busy}
            key={preset}
            onClick={() => setPrompt(preset)}
            className="rounded-full border border-white/15 px-3 py-1.5 text-[10px] text-slate-200 hover:bg-white/10"
          >
            {preset}
          </button>
        ))}
      </div>
      <label className="grid gap-2 text-xs">
        Describe your change
        <textarea
          maxLength={2000}
          rows={4}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Make this headline warmer and the text easier to read…"
          className="w-full resize-y rounded-xl border border-white/15 bg-white/5 p-3 text-sm text-white outline-none focus:border-emerald-300"
        />
      </label>
      <button
        className="my-3 w-full rounded-lg border border-white/20 p-3 text-xs disabled:opacity-40"
        disabled={disabled || busy || (scope !== "page" && !selected)}
        onClick={prepare}
      >
        Review content to share
      </button>
      {context.length > 0 && (
        <div className="mb-4 rounded-lg border border-white/15 p-3">
          <details>
            <summary className="cursor-pointer text-xs">{context.length} selected elements</summary>
            <div className="mt-2 max-h-36 overflow-auto text-xs text-slate-300">
              {context.map((item) => (
                <p className="mb-2 break-words" key={item.id}>
                  {item.tag}: {item.text || "(visual element)"}
                </p>
              ))}
            </div>
          </details>
          <label className="mt-3 flex items-start gap-2 text-[11px] leading-5 text-slate-300">
            <input
              type="checkbox"
              className="mt-1"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            Send this prompt and these elements’ text and styles, including any draft content, to
            Google Gemini.
          </label>
        </div>
      )}
      <button
        disabled={
          disabled ||
          busy ||
          !status?.configured ||
          !consent ||
          prompt.trim().length < 3 ||
          !context.length
        }
        onClick={() => void generate()}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#cfe9cd] px-4 py-3 font-semibold text-[#20362a] disabled:opacity-40"
      >
        {busy ? <Loader2 size={17} className="animate-spin" /> : <Wand2 size={17} />}
        {busy ? "Creating your proposal…" : "Generate suggestions"}
      </button>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-red-300/30 bg-red-500/10 p-3 text-xs text-red-100"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-xs leading-5 text-emerald-200">
          {notice}
        </p>
      )}
      {proposal && (
        <section className="mt-5">
          <h3 className="font-semibold">Your change preview</h3>
          <p className="my-3 text-xs leading-5 text-slate-300">{proposal.summary}</p>
          {proposal.changes.map((change, index) => (
            <label
              key={index}
              className="mb-3 block rounded-xl border border-white/15 bg-white/5 p-3"
            >
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={enabled.includes(index)}
                  onChange={(e) =>
                    setEnabled((current) =>
                      e.target.checked
                        ? [...current, index]
                        : current.filter((item) => item !== index)
                    )
                  }
                />
                {change.property}
              </div>
              <div className="break-words text-xs">
                <p className="text-slate-400 line-through">
                  {targets.current.get(change.id)?.before[change.property] || "(default)"}
                </p>
                <p className="mt-2 text-emerald-200">{change.value}</p>
              </div>
              <p className="mt-2 text-[10px] text-slate-400">{change.reason}</p>
            </label>
          ))}
          {proposal.changes.length > 0 && (
            <button
              disabled={!enabled.length || disabled || busy}
              onClick={apply}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-200 p-3 text-xs font-bold text-emerald-950 disabled:opacity-40"
            >
              <Check size={16} />
              Apply {enabled.length} changes to draft
            </button>
          )}
          <button
            className="mt-3 flex w-full items-center justify-center gap-2 p-2 text-xs text-slate-400"
            onClick={() => setProposal(null)}
          >
            <X size={14} />
            Dismiss proposal
          </button>
        </section>
      )}
      <p className="mt-4 text-[10px] leading-4 text-slate-400">
        AI suggests text and styling for existing elements. Review every suggestion; publishing is
        always your choice.
      </p>
    </div>
  );
}
