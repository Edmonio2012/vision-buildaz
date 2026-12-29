import { useEffect, useState } from "react";
import { SITE_PAGES, StudioError, studioRequest, type StudioAsset } from "@/lib/studio";
import { EMPTY_EXTRAS, isSiteExtras, safeUrl, youtubeId, type ExtraSection, type SiteExtras } from "@/lib/siteExtras";
import "@/styles/site-extras-manager.css";

interface RecordResponse {
  document: { draft: unknown; draft_version: number; published_version: number | null };
}

export function SiteExtrasManager({ assets }: { assets: StudioAsset[] }): JSX.Element {
  const [draft, setDraft] = useState<SiteExtras>(EMPTY_EXTRAS);
  const [version, setVersion] = useState(0);
  const [publishedVersion, setPublishedVersion] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void studioRequest<RecordResponse>("/admin/site/site-extras").then(({ document }) => {
      if (isSiteExtras(document.draft)) setDraft(document.draft);
      setVersion(document.draft_version);
      setPublishedVersion(document.published_version);
    }).catch((error: unknown) => { if (!(error instanceof StudioError && error.status === 404)) setMessage(error instanceof Error ? error.message : "Could not load sections."); });
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent): void => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change(next: SiteExtras): void { setDraft(next); setDirty(true); setMessage("Unsaved changes"); }
  function section(id: string, patch: Partial<ExtraSection>): void {
    change({ ...draft, sections: draft.sections.map((item) => item.id === id ? { ...item, ...patch } : item) });
  }
  function move(index: number, by: number): void {
    const next = [...draft.sections];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    change({ ...draft, sections: next });
  }
  function validate(): string | null {
    for (const item of draft.sections) {
      if (!item.title.trim()) return "Each section needs a heading.";
      if (item.kind === "image" && !safeUrl(item.mediaUrl, true)) return "Each image section needs an HTTPS or site image URL.";
      if (item.kind === "video" && !youtubeId(item.mediaUrl)) return "Each video section needs a valid YouTube link or ID.";
    }
    if (draft.popup.enabled && !draft.popup.title.trim()) return "The pop-up needs a heading.";
    if (draft.popup.buttonUrl && !safeUrl(draft.popup.buttonUrl, true)) return "The pop-up button needs an HTTPS or site link.";
    if (Boolean(draft.popup.buttonUrl) !== Boolean(draft.popup.buttonText)) return "Set both the pop-up button label and link, or leave both empty.";
    return null;
  }
  async function save(publish: boolean): Promise<void> {
    const error = validate();
    if (error) { setMessage(error); return; }
    setBusy(true);
    try {
      let nextVersion = version;
      if (dirty || version === 0) {
        const result = await studioRequest<RecordResponse>("/admin/site/site-extras", {
          method: "PUT", body: JSON.stringify({ draft: { ...draft, sections: draft.sections.map((item) => item.kind === "video" ? { ...item, mediaUrl: youtubeId(item.mediaUrl) || item.mediaUrl } : item) }, expectedVersion: version, title: "Page sections and pop-up" })
        });
        nextVersion = result.document.draft_version;
        setVersion(nextVersion);
        setDirty(false);
      }
      if (publish) {
        const result = await studioRequest<RecordResponse>("/admin/site/site-extras/publish", { method: "POST", body: JSON.stringify({ expectedVersion: nextVersion }) });
        setPublishedVersion(result.document.published_version);
        setMessage("Published. Visitors will see the changes when they reload.");
      } else setMessage("Draft saved. Publish when ready.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save changes."); }
    finally { setBusy(false); }
  }

  return <section className="vb-extras-manager">
    <div className="vb-extras-manager__head"><div><h2>Sections, videos, and pop-up</h2><p>Add content to any page. Save a draft, then publish it.</p></div>
      <div><button disabled={!dirty || busy} onClick={() => void save(false)} type="button">Save draft</button><button disabled={busy || (!dirty && version > 0 && version === publishedVersion)} onClick={() => void save(true)} type="button">Publish</button></div></div>
    {message ? <p aria-live="polite" className="vb-extras-manager__message">{message}</p> : null}
    <div className="vb-extras-manager__list">{draft.sections.map((item, index) => <article key={item.id}>
      <div className="vb-extras-manager__row"><h3>{item.title || `New section ${index + 1}`}</h3><label><input checked={item.visible} onChange={(event) => section(item.id, { visible: event.target.checked })} type="checkbox" /> Visible</label></div>
      <div className="vb-extras-manager__fields">
        <label>Page<select onChange={(event) => section(item.id, { page: event.target.value })} value={item.page}>{SITE_PAGES.map((page) => <option key={page.path} value={page.path}>{page.title}</option>)}</select></label>
        <label>Type<select onChange={(event) => section(item.id, { kind: event.target.value as ExtraSection["kind"], mediaUrl: "" })} value={item.kind}><option value="text">Text</option><option value="image">Image</option><option value="video">YouTube video</option></select></label>
        <label>Heading<input maxLength={160} onChange={(event) => section(item.id, { title: event.target.value })} value={item.title} /></label>
        <label>Text<textarea maxLength={2000} onChange={(event) => section(item.id, { body: event.target.value })} rows={3} value={item.body} /></label>
        {item.kind !== "text" ? <label>{item.kind === "video" ? "YouTube link or ID" : "Image URL"}<input maxLength={2048} onChange={(event) => section(item.id, { mediaUrl: event.target.value })} value={item.mediaUrl} /></label> : null}
        {item.kind === "image" ? <label>Choose from image library<select onChange={(event) => section(item.id, { mediaUrl: event.target.value })} value=""><option value="">Choose an image</option>{assets.map((asset) => <option key={asset.id} value={asset.url}>{asset.alt_text || asset.path}</option>)}</select></label> : null}
      </div>
      <div className="vb-extras-manager__actions"><button disabled={index === 0} onClick={() => move(index, -1)} type="button">↑ Move up</button><button disabled={index === draft.sections.length - 1} onClick={() => move(index, 1)} type="button">↓ Move down</button><button disabled={draft.sections.length >= 30} onClick={() => change({ ...draft, sections: [...draft.sections.slice(0, index + 1), { ...item, id: crypto.randomUUID(), title: `${item.title} copy` }, ...draft.sections.slice(index + 1)] })} type="button">Duplicate</button><button onClick={() => change({ ...draft, sections: draft.sections.filter((section) => section.id !== item.id) })} type="button">Remove</button></div>
    </article>)}</div>
    <button disabled={draft.sections.length >= 30} onClick={() => change({ ...draft, sections: [...draft.sections, { id: crypto.randomUUID(), page: "/", kind: "text", title: "", body: "", mediaUrl: "", visible: true }] })} type="button">+ Add section</button>
    <div className="vb-extras-manager__popup"><h3>Pop-up</h3><p>Shows once per visitor session. Visitors can close it.</p>
      <label><input checked={draft.popup.enabled} onChange={(event) => change({ ...draft, popup: { ...draft.popup, enabled: event.target.checked } })} type="checkbox" /> Show pop-up</label>
      <label>Heading<input maxLength={160} onChange={(event) => change({ ...draft, popup: { ...draft.popup, title: event.target.value } })} value={draft.popup.title} /></label>
      <label>Text<textarea maxLength={1000} onChange={(event) => change({ ...draft, popup: { ...draft.popup, body: event.target.value } })} rows={3} value={draft.popup.body} /></label>
      <label>Button label (optional)<input maxLength={80} onChange={(event) => change({ ...draft, popup: { ...draft.popup, buttonText: event.target.value } })} value={draft.popup.buttonText} /></label>
      <label>Button link (optional)<input maxLength={2048} onChange={(event) => change({ ...draft, popup: { ...draft.popup, buttonUrl: event.target.value } })} value={draft.popup.buttonUrl} /></label>
    </div>
  </section>;
}
