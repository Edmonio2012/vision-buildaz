import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { EMPTY_EXTRAS, isSiteExtras, safeUrl, youtubeId, type SiteExtras } from "@/lib/siteExtras";
import { VISUAL_EDITOR_MODE_KEY } from "@/lib/siteEditor";
import "@/styles/site-extras.css";

export function SiteExtrasView(): JSX.Element | null {
  const { pathname } = useLocation();
  const [extras, setExtras] = useState<SiteExtras>(EMPTY_EXTRAS);
  const [popupOpen, setPopupOpen] = useState(false);

  useEffect(() => {
    const base = String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
    if (!base) return;
    let cancelled = false;
    void fetch(`${base}/site/site-extras`).then((response) => response.ok ? response.json() : null)
      .then((result) => { if (!cancelled && isSiteExtras(result?.document?.published)) setExtras(result.document.published); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!extras.popup.enabled || pathname.startsWith("/admin") || sessionStorage.getItem(VISUAL_EDITOR_MODE_KEY) === "true" || sessionStorage.getItem("vision-popup-seen")) return;
    const timer = window.setTimeout(() => {
      sessionStorage.setItem("vision-popup-seen", "true");
      setPopupOpen(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [extras.popup.enabled, pathname]);

  useEffect(() => {
    if (!popupOpen) return;
    const close = (event: KeyboardEvent): void => { if (event.key === "Escape") setPopupOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [popupOpen]);

  if (pathname.startsWith("/admin")) return null;
  const sections = extras.sections.filter((item) => item.visible && item.page === pathname);
  return <>
    {sections.map((item) => <section className="vb-extra" key={item.id}>
      <div className="vb-extra__inner">
        <div><h2>{item.title}</h2>{item.body ? <p>{item.body}</p> : null}</div>
        {item.kind === "image" && safeUrl(item.mediaUrl, true) ? <img alt={item.title} loading="lazy" src={item.mediaUrl} /> : null}
        {item.kind === "video" && youtubeId(item.mediaUrl) ? <iframe allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" src={`https://www.youtube-nocookie.com/embed/${youtubeId(item.mediaUrl)}`} title={item.title} /> : null}
      </div>
    </section>)}
    {popupOpen && extras.popup.enabled ? <div className="vb-popup-backdrop" onClick={() => setPopupOpen(false)} role="presentation">
      <div aria-labelledby="vb-popup-title" aria-modal="true" className="vb-popup" onClick={(event) => event.stopPropagation()} role="dialog">
        <button aria-label="Close pop-up" className="vb-popup__close" onClick={() => setPopupOpen(false)} type="button">×</button>
        <h2 id="vb-popup-title">{extras.popup.title}</h2>
        {extras.popup.body ? <p>{extras.popup.body}</p> : null}
        {extras.popup.buttonText && safeUrl(extras.popup.buttonUrl, true) ? <a href={extras.popup.buttonUrl}>{extras.popup.buttonText}</a> : null}
      </div>
    </div> : null}
  </>;
}
