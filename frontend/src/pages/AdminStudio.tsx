import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe2,
  History,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings2,
  Sparkles,
  Upload,
  X
} from "lucide-react";
import {
  clearAdminAccessToken,
  getAdminAccessToken,
  hasSupabaseAdminAuth,
  signInAdminWithSupabase,
  uploadEditorImage,
  VISUAL_EDITOR_MODE_KEY
} from "@/lib/siteEditor";
import {
  SITE_PAGES,
  StudioError,
  studioRequest,
  type StudioDocument,
  type StudioAsset,
  type StudioRevision
} from "@/lib/studio";
import "@/styles/studio.css";
import { SiteExtrasManager } from "@/components/SiteExtrasManager";

type Tab = "Overview" | "Pages" | "Sections" | "Images" | "History" | "Settings";
const tabs = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Pages", icon: FileText },
  { name: "Sections", icon: FileText },
  { name: "Images", icon: Image },
  { name: "History", icon: History },
  { name: "Settings", icon: Settings2 }
] as const;
const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : "Not published yet";

export function AdminStudio(): JSX.Element {
  const [authed, setAuthed] = useState(Boolean(getAdminAccessToken()));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [tab, setTab] = useState<Tab>("Overview");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [document, setDocument] = useState<StudioDocument | null>(null);
  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [revisions, setRevisions] = useState<StudioRevision[]>([]);
  const [ai, setAi] = useState<{ configured: boolean; model: string } | null>(null);
  const [restore, setRestore] = useState<StudioRevision | null>(null);

  function logout() {
    clearAdminAccessToken();
    sessionStorage.removeItem("admin_auth");
    sessionStorage.removeItem(VISUAL_EDITOR_MODE_KEY);
    setAuthed(false);
    setPassword("");
  }
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      let doc: StudioDocument | null = null;
      try {
        doc = (await studioRequest<{ document: StudioDocument }>("/admin/site/full-site")).document;
      } catch (err) {
        if (!(err instanceof StudioError && err.status === 404)) throw err;
      }
      setDocument(doc);
      const [images, history, status] = await Promise.all([
        studioRequest<{ assets: StudioAsset[] }>("/admin/assets"),
        doc
          ? studioRequest<{ revisions: StudioRevision[] }>("/admin/site/full-site/revisions")
          : Promise.resolve({ revisions: [] }),
        studioRequest<{ configured: boolean; model: string }>("/admin/ai/status").catch(() => null)
      ]);
      setAssets(images.assets);
      setRevisions(history.revisions);
      setAi(status);
    } catch (err) {
      if (err instanceof StudioError && [401, 403].includes(err.status)) logout();
      setError(err instanceof Error ? err.message : "Could not load your website.");
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (authed) void refresh();
  }, [authed]);
  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (!hasSupabaseAdminAuth())
        throw new Error(
          "Sign-in is not configured yet. Add the Supabase and backend values to the frontend environment."
        );
      await signInAdminWithSupabase(email.trim(), password);
      sessionStorage.setItem(
        "admin_auth",
        JSON.stringify({ authenticated: true, lastActive: Date.now() })
      );
      setPassword("");
      setAuthed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }
  function edit(path = "/", aiMode = false) {
    sessionStorage.setItem(
      "admin_auth",
      JSON.stringify({ authenticated: true, lastActive: Date.now() })
    );
    sessionStorage.setItem(VISUAL_EDITOR_MODE_KEY, "true");
    sessionStorage.setItem("studio_ai_open", String(aiMode));
    window.location.assign(path);
  }
  async function upload(file?: File) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError("Choose an image smaller than 5 MB.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await uploadEditorImage(file, file.name.replace(/\.[^.]+$/, ""));
      await refresh();
      setNotice("Image added to your library.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function restoreRevision() {
    if (!restore || !document) return;
    setBusy(true);
    try {
      await studioRequest(`/admin/site/full-site/revisions/${restore.id}/restore`, {
        method: "POST",
        body: JSON.stringify({ expectedVersion: document.draft_version })
      });
      setRestore(null);
      await refresh();
      setNotice("Version restored to your draft. Review it in the editor before publishing.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!authed)
    return (
      <main className="studio studio-login">
        <div className="studio-login-story">
          <a className="studio-brand" href="/">
            V<span>VISION BUILDAZ</span>
          </a>
          <div>
            <span className="studio-eyebrow">YOUR VISION. YOUR WEBSITE.</span>
            <h1>
              A little change.
              <br />A bigger impact.
            </h1>
            <p>A calm space to create, refine, and share what’s next.</p>
            <div className="studio-login-art">
              <span />
              <span />
              <span />
            </div>
          </div>
          <small>Made for the people behind the vision.</small>
        </div>
        <div className="studio-login-form">
          <form onSubmit={login}>
            <span className="studio-eyebrow">WELCOME BACK</span>
            <h2>Make yourself at home.</h2>
            <p>Sign in to manage your website.</p>
            {error && (
              <div className="studio-alert" role="alert">
                {error}
              </div>
            )}
            <label>
              Email address
              <input
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Password
              <div className="studio-password">
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button className="studio-button primary" disabled={busy}>
              {busy ? "Signing in…" : "Open your studio"}
              <ArrowRight size={18} />
            </button>
            <a href="/">← Back to the website</a>
          </form>
        </div>
      </main>
    );
  const changed = document && document.draft_version !== document.published_version;
  const pages = SITE_PAGES.filter((page) =>
    `${page.title} ${page.path}`.toLowerCase().includes(search.toLowerCase())
  );
  return (
    <main className="studio studio-shell">
      {menu && (
        <button
          className="studio-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`studio-sidebar ${menu ? "open" : ""}`}>
        <a href="/admin" className="studio-brand">
          V
          <span>
            VISION BUILDAZ<small>Website studio</small>
          </span>
        </a>
        <span className="studio-nav-label">WORKSPACE</span>
        <nav>
          {tabs.map(({ name, icon: Icon }) => (
            <button
              key={name}
              aria-current={tab === name ? "page" : undefined}
              className={tab === name ? "active" : ""}
              onClick={() => {
                setTab(name);
                setMenu(false);
                setSearch("");
              }}
            >
              <Icon size={19} />
              {name}
              {name === "Images" && <small>{assets.length}</small>}
            </button>
          ))}
        </nav>
        <div className="studio-sidebar-ai">
          <Sparkles size={23} />
          <h3>A little help from AI</h3>
          <p>
            Find the right words.
            <br />
            Give your page a fresh look.
          </p>
          <button onClick={() => edit("/", true)}>
            Meet your assistant <ArrowUpRight size={16} />
          </button>
        </div>
        <div className="studio-sidebar-bottom">
          <a href="/admin/advanced">
            <Settings2 size={17} />
            Advanced tools
            <ArrowUpRight size={14} />
          </a>
          <button onClick={logout}>
            <LogOut size={17} />
            Sign out
          </button>
          <div className="studio-profile">
            <span>VB</span>
            <div>
              Vision Buildaz<small>Administrator</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="studio-main">
        <header className="studio-topbar">
          <button
            className="studio-mobile-toggle"
            aria-label="Open navigation"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <span>
            Workspace <ChevronRight size={14} /> <strong>{tab}</strong>
          </span>
          <a href="/" target="_blank" rel="noreferrer">
            View website <ExternalLink size={15} />
          </a>
        </header>
        <div className="studio-content">
          <div className="studio-heading">
            <div>
              <span className="studio-eyebrow">YOUR WEBSITE, MADE SIMPLE</span>
              <h1>
                {tab === "Overview"
                  ? "Let’s bring your vision to life."
                  : tab === "Settings"
                    ? "Your connections."
                    : tab === "History"
                      ? "Room to try. Freedom to go back."
                      : tab === "Images"
                        ? "Your image library."
                        : tab === "Sections" ? "Build out your pages." : "Every page, in one place."}
              </h1>
              <p>
                {tab === "Overview"
                  ? "A fresh idea? A small update? You’re in the right place."
                  : tab === "History"
                    ? "Saved drafts and published versions, ready when you need them."
                    : tab === "Images"
                      ? "Upload once. Use your images across the website."
                      : tab === "Pages"
                        ? "Choose a page, click an element, and make it yours."
                        : tab === "Sections" ? "Add sections, videos, and a pop-up, then publish." : "Check your website services and publishing setup."}
              </p>
            </div>
            <button className="studio-button primary" onClick={() => edit()}>
              Edit website <ArrowUpRight size={18} />
            </button>
          </div>
          {error && (
            <div role="alert" className="studio-alert">
              {error}
              <button onClick={() => void refresh()}>Try again</button>
            </div>
          )}
          {notice && (
            <div role="status" className="studio-notice">
              <Check size={17} />
              {notice}
              <button aria-label="Dismiss message" onClick={() => setNotice("")}>
                <X size={16} />
              </button>
            </div>
          )}
          {loading && (
            <p role="status" className="studio-muted">
              Loading your workspace…
            </p>
          )}
          {tab === "Sections" && <SiteExtrasManager assets={assets} />}
          {tab === "Overview" && (
            <>
              <div className="studio-hero-grid">
                <section className="studio-hero">
                  <span className="studio-pill">
                    <span /> YOUR NEXT CHAPTER
                  </span>
                  <h2>
                    Big ideas.
                    <br />
                    Easy updates.
                  </h2>
                  <p>
                    Edit words, refresh images, and fine-tune the details.
                    <br />
                    Your website is ready for what’s next.
                  </p>
                  <button className="studio-button" onClick={() => edit()}>
                    Start editing <ArrowRight size={18} />
                  </button>
                  <div className="studio-hero-shape" aria-hidden="true">
                    <div />
                    <div />
                    <div />
                  </div>
                </section>
                <section className="studio-ai-card">
                  <span className="studio-ai-icon">
                    <Sparkles size={25} />
                  </span>
                  <span className="studio-eyebrow">YOUR CREATIVE PARTNER</span>
                  <h2>
                    A helping hand,
                    <br />
                    powered by Gemini.
                  </h2>
                  <p>
                    “Make this headline more inspiring.”
                    <br />
                    Just ask. Review the idea. Make it yours.
                  </p>
                  <button onClick={() => edit("/", true)}>
                    Create with AI <ArrowUpRight size={18} />
                  </button>
                  <small>
                    {ai?.configured
                      ? "● Assistant connected"
                      : "Connect your Gemini key to get started"}
                  </small>
                </section>
              </div>
              <div className="studio-stats">
                <div>
                  <Globe2 />
                  <span>
                    Website pages<strong>{SITE_PAGES.length}</strong>
                  </span>
                </div>
                <div>
                  <Image />
                  <span>
                    Library images<strong>{assets.length}</strong>
                  </span>
                </div>
                <div>
                  <Clock3 />
                  <span>
                    Publishing status
                    <strong>
                      {document ? (changed ? "Draft changes" : "Up to date") : "No saved edits yet"}
                    </strong>
                  </span>
                </div>
              </div>
            </>
          )}
          {(tab === "Overview" || tab === "Pages") && (
            <section>
              <div className="studio-section-heading">
                <h2>
                  {tab === "Overview" ? "Make your next update" : "Website pages"}
                  <span>{SITE_PAGES.length} pages</span>
                </h2>
                <label className="studio-search">
                  <Search size={17} />
                  <input
                    aria-label="Search pages"
                    placeholder="Find a page…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
              </div>
              <div className="studio-pages">
                {pages.map((page, i) => (
                  <article className="studio-page" key={page.path}>
                    <div className={`studio-page-preview tone-${i % 3}`} aria-hidden="true">
                      <span>VISION BUILDAZ</span>
                      <div>{page.title}</div>
                      <i />
                      <i />
                      <b />
                    </div>
                    <div className="studio-page-details">
                      <small>{page.category}</small>
                      <h3>{page.title}</h3>
                      <p>{page.description}</p>
                      <div>
                        <button onClick={() => edit(page.path)}>
                          Edit page <ArrowRight size={15} />
                        </button>
                        <a
                          aria-label={`View ${page.title}`}
                          href={page.path}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <ExternalLink size={16} />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
              {pages.length === 0 && <p className="studio-empty">No pages match that search.</p>}
            </section>
          )}
          {tab === "Images" && (
            <section>
              <div className="studio-section-heading">
                <h2>
                  All images <span>{assets.length}</span>
                </h2>
                <label className="studio-button primary">
                  {busy ? "Uploading…" : "Upload image"}
                  <Upload size={17} />
                  <input
                    hidden
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    disabled={busy}
                    onChange={(e) => {
                      void upload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <p className="studio-muted">
                PNG, JPG, WebP or GIF · up to 5 MB. Copy an image link to use in the editor.
              </p>
              <div className="studio-images">
                {assets.map((asset) => (
                  <article key={asset.id}>
                    <img src={asset.url} alt={asset.alt_text || "Uploaded image"} loading="lazy" />
                    <div>
                      <strong>{asset.alt_text || asset.path.split("/").pop()}</strong>
                      <small>{Math.round(asset.size_bytes / 1024)} KB</small>
                      <button
                        onClick={() =>
                          void navigator.clipboard
                            .writeText(asset.url)
                            .then(() => setNotice("Image link copied."))
                            .catch(() => setError("Clipboard access was denied."))
                        }
                      >
                        <Copy size={15} />
                        Copy link
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {assets.length === 0 && (
                <div className="studio-empty">
                  <Image size={36} />
                  <h3>A place for your best images.</h3>
                  <p>Upload your first image using the button above.</p>
                </div>
              )}
            </section>
          )}
          {tab === "History" && (
            <section className="studio-history">
              {revisions.map((revision) => (
                <article key={revision.id}>
                  <span className="studio-history-icon">
                    <History size={19} />
                  </span>
                  <div>
                    <h3>
                      Version {revision.version}{" "}
                      <span className="studio-pill">{revision.state}</span>
                    </h3>
                    <p>
                      {revision.note || "Website update"} · {date(revision.created_at)}
                    </p>
                  </div>
                  <button
                    className="studio-button"
                    disabled={busy}
                    onClick={() => setRestore(revision)}
                  >
                    Restore draft
                  </button>
                </article>
              ))}
              {revisions.length === 0 && (
                <div className="studio-empty">
                  <History size={36} />
                  <h3>Your story starts here.</h3>
                  <p>Save a draft in the website editor to create your first version.</p>
                </div>
              )}
            </section>
          )}
          {tab === "Settings" && (
            <section className="studio-settings">
              <article>
                <Globe2 />
                <div>
                  <h3>Website content</h3>
                  <p>
                    {error
                      ? "Connection needs attention"
                      : loading
                        ? "Checking connection…"
                        : "Connected to your backend"}
                  </p>
                  <small>Latest publication: {date(document?.published_at ?? null)}</small>
                </div>
                <button className="studio-button" onClick={() => void refresh()} disabled={loading}>
                  Check again
                </button>
              </article>
              <article>
                <Sparkles />
                <div>
                  <h3>Gemini assistant</h3>
                  <p>
                    {ai?.configured
                      ? `Connected · ${ai.model}`
                      : "Add GEMINI_API_KEY to backend/.env, then restart the backend."}
                  </p>
                  <small>
                    The key stays on the server. AI proposals are reviewed before publishing.
                  </small>
                </div>
              </article>
              <article>
                <Settings2 />
                <div>
                  <h3>Advanced tools</h3>
                  <p>Existing classroom, announcements, and social-link tools.</p>
                  <small>These older tools currently save to this browser only.</small>
                </div>
                <a className="studio-button" href="/admin/advanced">
                  Open tools <ArrowUpRight size={16} />
                </a>
              </article>
            </section>
          )}
          <footer className="studio-footer">
            <span>Built for your next big idea.</span>
            <span>Vision Buildaz · Website studio</span>
          </footer>
        </div>
      </div>
      {restore && (
        <div className="studio-modal-backdrop">
          <section
            className="studio-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="restore-title"
          >
            <History size={28} />
            <h2 id="restore-title">Restore version {restore.version}?</h2>
            <p>
              This replaces the current saved draft. Your live website stays as it is until you
              publish.
            </p>
            <div>
              <button
                className="studio-button"
                autoFocus
                disabled={busy}
                onClick={() => setRestore(null)}
              >
                Cancel
              </button>
              <button
                className="studio-button primary"
                disabled={busy}
                onClick={() => void restoreRevision()}
              >
                {busy ? "Restoring…" : "Restore draft"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
