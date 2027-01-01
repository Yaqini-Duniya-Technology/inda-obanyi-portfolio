import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import fallbackProjects from "../data/projects";
import { usePortfolio } from "../cms/PortfolioContext";
import {
  cmsConfigured, currentAdmin, logIn, logOut, readDrafts,
  readRevisions, saveDraft, publish, unpublish, uploadImage,
} from "../cms/api";

const sections = [
  ["hero", "Hero introduction"], ["about", "About me"], ["skills", "Skills"],
  ["experience", "Experience"], ["certifications", "Certifications"],
  ["contact", "Contact"], ["announcement", "Announcement"],
];
const emptyProject = (id) => ({
  id, title: "", category: "Software / AI", status: "Under Development",
  developmentStatus: "Under Development", shortDescription: "", description: "",
  image: "", github: "", demo: "", featured: false, hidden: false,
  technologies: [], metrics: [], highlights: [], engineeringEvidence: [],
});
const emptySection = (id) => ({
  title: sections.find(([key]) => key === id)?.[1] || id,
  subtitle: "", body: "", image: "", buttonText: "", buttonUrl: "",
});
const inputClass = "w-full rounded-xl border border-white/20 bg-zinc-900 px-3 py-3 text-base text-white placeholder:text-gray-400 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30";
const buttonClass = "rounded-xl px-4 py-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400";
function Field({ label, value, onChange, multiline = false, type = "text" }) {
  return <label className="block space-y-2 text-sm text-gray-200"><span>{label}</span>
    {multiline ? <textarea rows={4} className={inputClass} value={value ?? ""} onChange={event => onChange(event.target.value)} />
      : <input type={type} className={inputClass} value={value ?? ""} onChange={event => onChange(event.target.value)} />}
  </label>;
}
export default function Admin() {
  const { projects: publishedProjects, refresh } = usePortfolio();
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [authChecking, setAuthChecking] = useState(cmsConfigured);
  const [drafts, setDrafts] = useState([]);
  const [selected, setSelected] = useState("project:fraudguard-ai");
  const [form, setForm] = useState({});
  const [rawMode, setRawMode] = useState(false);
  const [preview, setPreview] = useState(false);
  const [rawJson, setRawJson] = useState("");
  const [revisions, setRevisions] = useState([]);
  const [newId, setNewId] = useState("");
  const [uploading, setUploading] = useState(false);
  const isProject = selected.startsWith("project:");
  const id = selected.split(":").slice(1).join(":");
  const sectionIds = sections.map(([key]) => "section:" + key);
  const projectIds = Array.from(new Set([
    ...fallbackProjects.map(x => x.id),
    ...publishedProjects.map(x => x.id),
    ...drafts.filter(x => x.slug.startsWith("project:")).map(x => x.slug.slice(8)),
  ]));
  const selectionOptions = [
    ...projectIds.map(id => ({ value: "project:" + id, label: publishedProjects.find(p => p.id === id)?.title || fallbackProjects.find(p => p.id === id)?.title || id })),
    ...sections.map(([id, name]) => ({ value: "section:" + id, label: name })),
  ];
  const loadDrafts = useCallback(async () => { setDrafts(await readDrafts()); }, []);
  useEffect(() => {
    if (!cmsConfigured) return;
    currentAdmin().then(async admin => {
      setUser(admin);
      if (admin) await loadDrafts();
    }).catch(e => setError(e.message)).finally(() => setAuthChecking(false));
  }, [loadDrafts]);
  useEffect(() => {
    const draft = drafts.find(row => row.slug === selected)?.content;
    const fallback = isProject ? (publishedProjects.find(p => p.id === id) || fallbackProjects.find(p => p.id === id) || emptyProject(id)) : emptySection(id);
    const value = { ...fallback, ...(draft || {}) };
    setForm(value);
    setRawJson(JSON.stringify(value, null, 2));
    setRawMode(false);
    setPreview(false);
    if (user) readRevisions(selected).then(setRevisions).catch(() => setRevisions([]));
  }, [selected, drafts, publishedProjects, user]);
  function edit(name, value) { setForm(old => ({ ...old, [name]: value })); }
  const changed = useMemo(() => JSON.stringify(form), [form]);
  useEffect(() => { if (!rawMode) setRawJson(JSON.stringify(form, null, 2)); }, [changed, rawMode]);
  function payload() {
    const value = rawMode ? JSON.parse(rawJson) : form;
    if (!value || Array.isArray(value) || typeof value !== "object") throw new Error("Content must be a JSON object.");
    if (isProject) {
      if (value.id !== id) throw new Error("Project ID must match the selected project.");
      if (!value.title?.trim()) throw new Error("Please enter the project title.");
    }
    return value;
  }
  async function perform(fn, success) {
    setBusy(true); setError(""); setMessage("");
    try { await fn(); await loadDrafts(); await refresh(); setMessage(success); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function login(event) {
    event.preventDefault();
    await perform(async () => {
      await logIn(email.trim(), password);
      const admin = await currentAdmin();
      if (!admin) { await logOut(); throw new Error("Your account is not on the approved portfolio administrators list."); }
      setUser(admin); setPassword("");
    }, "Signed in as portfolio administrator.");
  }
  async function signout() {
    await logOut(); setUser(null); setDrafts([]); setRevisions([]); setMessage("Signed out.");
  }
  async function doUpload(event) {
    const file = event.target.files?.[0]; if (!file) return;
    setUploading(true); setError("");
    try { edit("image", await uploadImage(file)); setMessage("Image uploaded. Save the draft to keep the new image."); }
    catch (e) { setError(e.message); }
    finally { setUploading(false); event.target.value = ""; }
  }
  function createProject() {
    const id = newId.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) { setError("Use a lowercase slug such as my-new-project."); return; }
    if (projectIds.includes(id)) { setError("That project ID already exists."); return; }
    setSelected("project:" + id);
    setForm(emptyProject(id));
    setNewId("");
    setError("");
  }
  return <main id="main-content" tabIndex={-1} className="min-h-screen bg-black px-4 py-10 text-white sm:px-7">
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-cyan-400">Private workspace</p><h1 className="mt-2 text-3xl font-bold">Portfolio CMS</h1><p className="mt-2 text-sm text-gray-300">Mobile editing · Drafts · Publishing · Media · History</p></div>
        <div className="flex gap-2"><Link to="/" className={buttonClass + " border border-white/30"}>View portfolio</Link>{user && <button className={buttonClass + " border border-white/30"} onClick={signout}>Sign out</button>}</div>
      </header>
      {!cmsConfigured ? <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-amber-100"><h2 className="text-lg font-bold">CMS connection not configured</h2><p className="mt-2 text-sm">Connect a dedicated Supabase project, run the secure schema, and set the two Vercel environment variables before signing in. The public portfolio remains available.</p><a className="mt-3 inline-block underline" href="https://github.com/Yaqini-Duniya-Technology/inda-obanyi-portfolio/blob/main/docs/PORTFOLIO-CMS.md" target="_blank" rel="noreferrer">Read setup instructions</a></div> : null}
      {authChecking && <p role="status">Checking administrator access…</p>}
      {error && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-4 text-red-200">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-cyan-400/40 bg-cyan-400/10 p-4 text-cyan-100">{message}</p>}
      {cmsConfigured && !authChecking && !user && <form onSubmit={login} className="mx-auto max-w-md space-y-4 rounded-2xl border border-white/15 bg-zinc-950 p-6">
        <h2 className="text-xl font-semibold">Administrator sign in</h2>
        <Field label="Email" type="email" value={email} onChange={setEmail}/>
        <Field label="Password" type="password" value={password} onChange={setPassword}/>
        <button disabled={busy} className={buttonClass + " w-full bg-cyan-400 text-black disabled:opacity-50"}>Sign in</button>
        <p className="text-sm text-gray-400">Registration is intentionally disabled. Only existing verified accounts approved in the database may edit.</p>
      </form>}
      {user && <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="space-y-4 rounded-2xl border border-white/15 bg-zinc-950 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-300">Content entries</p>
          <label className="block space-y-2 text-sm"><span>Select an entry</span>
            <select className={inputClass} value={selected} onChange={event => setSelected(event.target.value)}>
              {selectionOptions.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
              {!selectionOptions.some(o => o.value === selected) && <option value={selected}>{selected}</option>}
            </select>
          </label>
          <div className="border-t border-white/15 pt-4"><p className="mb-2 text-sm">New project</p><div className="space-y-2"><input className={inputClass} value={newId} onChange={event => setNewId(event.target.value)} placeholder="new-project-id"/><button className={buttonClass + " w-full border border-cyan-400 text-cyan-300"} onClick={createProject}>Create project</button></div></div>
          <p className="text-xs leading-6 text-gray-400">Select a project or site section, edit it, save a private draft, preview, then publish. Published content appears on the public site.</p>
        </aside>
        <section className="min-w-0 space-y-5 rounded-2xl border border-white/15 bg-zinc-950 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="text-xl font-bold">{isProject ? "Project editor" : "Section editor"}</h2><p className="text-xs text-gray-400">{selected}</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rawMode} onChange={e => setRawMode(e.target.checked)}/> Advanced JSON</label></div>
          {rawMode ? <Field label="Complete JSON document" multiline value={rawJson} onChange={setRawJson}/> : <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" value={form.title} onChange={v => edit("title", v)}/>
            <Field label={isProject ? "Category" : "Subtitle"} value={isProject ? form.category : form.subtitle} onChange={v => edit(isProject ? "category" : "subtitle", v)}/>
            {isProject && <><Field label="Development stage" value={form.developmentStatus || form.status} onChange={v => { edit("developmentStatus", v); edit("status", v); }}/><Field label="Demo URL" type="url" value={form.demo} onChange={v => edit("demo", v)}/><Field label="GitHub URL" type="url" value={form.github} onChange={v => edit("github", v)}/></>}
            <div className="sm:col-span-2"><Field label={isProject ? "Short summary" : "Body"} value={isProject ? form.shortDescription : form.body} multiline onChange={v => edit(isProject ? "shortDescription" : "body", v)}/></div>
            {isProject && <div className="sm:col-span-2"><Field label="Full project description" multiline value={form.description} onChange={v => edit("description", v)}/></div>}
            <Field label="Image URL" value={form.image} onChange={v => edit("image", v)}/>
            <label className="block space-y-2 text-sm"><span>Upload image from phone (5 MB max)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={doUpload} className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-400 file:px-3 file:py-2 file:font-bold file:text-black"/>{uploading && <span role="status">Uploading image…</span>}</label>
            {isProject && <><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(form.featured)} onChange={e => edit("featured", e.target.checked)}/> Featured project</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(form.hidden)} onChange={e => edit("hidden", e.target.checked)}/> Hide project from public lists</label><Field label="Display order (lower first)" type="number" value={form.sortOrder ?? 999} onChange={v => edit("sortOrder", Number(v))}/></>}
          </div>}
          {form.image && <img alt="Selected media preview" src={form.image} className="max-h-52 max-w-full rounded-xl border border-white/15 object-contain"/>}
          <div className="flex flex-wrap gap-2 border-t border-white/15 pt-5">
            <button disabled={busy} className={buttonClass + " bg-white text-black disabled:opacity-50"} onClick={() => perform(async () => saveDraft(selected, payload(), user.id), "Private draft saved.")}>Save draft</button>
            <button disabled={busy} className={buttonClass + " bg-cyan-400 text-black disabled:opacity-50"} onClick={() => perform(async () => { const content = payload(); await saveDraft(selected, content, user.id); await publish(selected, content, user.id); }, "Published successfully. The public site will use the new content.")}>Publish</button>
            <button disabled={busy} className={buttonClass + " border border-white/30 text-white disabled:opacity-50"} onClick={() => perform(async () => unpublish(selected, user.id), "Unpublished. Default portfolio content may reappear for built-in entries.")}>Unpublish</button>
            <button className={buttonClass + " border border-white/30"} onClick={() => { try { setForm(payload()); setRawMode(false); setPreview(v => !v); setError(""); } catch(e) { setError(e.message); } }}>{preview ? "Close preview" : "Preview draft"}</button>
          </div>
          {preview && <div className="rounded-2xl border border-cyan-400/40 bg-black p-5" aria-label="Private unpublished preview">
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-cyan-300">Draft preview — not yet public</p>
            {form.image && <img alt={form.title || "Draft illustration"} src={form.image} className="mb-5 max-h-72 w-full rounded-xl object-cover"/>}
            <p className="text-sm uppercase tracking-widest text-cyan-400">{form.category || form.subtitle || ""}</p>
            <h3 className="mt-2 text-2xl font-bold">{form.title || "Untitled draft"}</h3>
            {isProject && <p className="mt-2 text-sm text-cyan-200">{form.developmentStatus || form.status}</p>}
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-200">{isProject ? (form.shortDescription || form.description) : form.body}</p>
            {isProject && <p className="mt-4 text-xs text-gray-400">Full case-study metrics and links remain available in the published project view.</p>}
          </div>}
          <div className="space-y-3 border-t border-white/15 pt-5"><h3 className="font-semibold">Recent revisions</h3>{revisions.length === 0 && <p className="text-sm text-gray-400">No recorded revisions yet.</p>}{revisions.map(revision => <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 p-3" key={revision.id}><span className="text-sm text-gray-300">{revision.event} · {new Date(revision.created_at).toLocaleString()}</span><button className={buttonClass + " border border-white/25"} onClick={() => { if (revision.content?.unpublished) return; setForm(revision.content); setRawJson(JSON.stringify(revision.content, null, 2)); setRawMode(false); setMessage("Earlier version loaded into editor. Save and publish to restore it."); }}>Load version</button></div>)}</div>
        </section>
      </div>}
    </div>
  </main>;
}
