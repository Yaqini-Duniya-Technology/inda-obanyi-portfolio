// Supabase REST + Auth client without service-role credentials or build dependencies.
// Public reads are safe under RLS. Authenticated writes require admin membership.
const base = (import.meta.env.VITE_SUPABASE_URL || "https://mwuidtoipgjoxxournfv.supabase.co").replace(/\/$/, "");
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_wm_vh_Z7luHTp7tdIA-dVg__WEPFXe8";
export const cmsConfigured = Boolean(base && key);
const storageKey = "indaverse-portfolio-cms-session";
let session = null;
try { session = JSON.parse(localStorage.getItem(storageKey) || "null"); } catch { /* invalid cached session */ }

function headers(token, extra = {}) {
  return { apikey: key, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}
async function request(path, { method = "GET", token, body, extra = {}, raw = false } = {}) {
  if (!cmsConfigured) throw new Error("Portfolio CMS is not connected to Supabase yet.");
  const response = await fetch(base + path, {
    method, headers: headers(token, { ...(body && !raw ? { "Content-Type": "application/json" } : {}), ...extra }),
    ...(body != null ? { body: raw ? body : JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try { const error = await response.json(); detail = error.msg || error.message || error.error_description || detail; } catch { /* response is not JSON */ }
    throw new Error(detail);
  }
  if (response.status === 204 || response.headers.get("content-length") === "0") return null;
  if (raw) return response;
  return response.json();
}
function store(value) {
  session = value;
  if (value) localStorage.setItem(storageKey, JSON.stringify(value));
  else localStorage.removeItem(storageKey);
}
export async function logIn(email, password) {
  const value = await request("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } });
  store(value);
  return value;
}
export async function logOut() {
  try { if (session?.access_token) await request("/auth/v1/logout", { method: "POST", token: session.access_token }); }
  catch { /* local sign-out must still succeed when offline */ }
  finally { store(null); }
}
export async function authToken() {
  if (!session?.access_token) return null;
  if ((session.expires_at || 0) * 1000 > Date.now() + 60000) return session.access_token;
  if (!session.refresh_token) { store(null); return null; }
  try {
    const refreshed = await request("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", body: { refresh_token: session.refresh_token }
    });
    store(refreshed);
    return refreshed.access_token;
  } catch { store(null); return null; }
}
export async function currentAdmin() {
  const token = await authToken();
  if (!token) return null;
  const user = await request("/auth/v1/user", { token });
  const rows = await request(`/rest/v1/portfolio_admins?user_id=eq.${encodeURIComponent(user.id)}&select=user_id`, { token });
  return rows?.length ? user : null;
}
export async function readPublished() {
  if (!cmsConfigured) return [];
  return request("/rest/v1/portfolio_public?select=slug,content,published_at&order=slug.asc");
}
async function adminRequest(path, options = {}) {
  const token = await authToken();
  if (!token) throw new Error("Please sign in again.");
  return request(path, { ...options, token });
}
export async function readDrafts() {
  return adminRequest("/rest/v1/portfolio_drafts?select=slug,content,updated_at&order=slug.asc");
}
export async function readRevisions(slug) {
  return adminRequest(`/rest/v1/portfolio_revisions?slug=eq.${encodeURIComponent(slug)}&select=id,content,event,created_at&order=created_at.desc&limit=20`);
}
export async function saveDraft(slug, content, userId, event = "save") {
  await adminRequest("/rest/v1/portfolio_drafts?on_conflict=slug", {
    method: "POST", extra: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: { slug, content, updated_by: userId, updated_at: new Date().toISOString() }
  });
  await logRevision(slug, content, userId, event);
}
async function logRevision(slug, content, userId, event) {
  await adminRequest("/rest/v1/portfolio_revisions", {
    method: "POST", extra: { Prefer: "return=minimal" }, body: { slug, content, editor_id: userId, event }
  });
}
export async function publish(slug, content, userId) {
  await adminRequest("/rest/v1/portfolio_public?on_conflict=slug", {
    method: "POST", extra: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: { slug, content, published_at: new Date().toISOString() }
  });
  await logRevision(slug, content, userId, "publish");
}
export async function unpublish(slug, userId) {
  await adminRequest(`/rest/v1/portfolio_public?slug=eq.${encodeURIComponent(slug)}`, { method: "DELETE" });
  await logRevision(slug, { unpublished: true }, userId, "unpublish");
}
export async function uploadImage(file) {
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) throw new Error("Only JPEG, PNG, WebP and GIF are allowed.");
  if (file.size > 5 * 1024 * 1024) throw new Error("The image must be under 5 MB.");
  const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" })[file.type];
  const path = `images/${crypto.randomUUID()}.${ext}`;
  const response = await adminRequest(`/storage/v1/object/portfolio-media/${path}`, {
    method: "POST", raw: true, body: file, extra: { "Content-Type": file.type, "Cache-Control": "3600" }
  });
  if (!response.ok) throw new Error("Upload failed.");
  return `${base}/storage/v1/object/public/portfolio-media/${path}`;
}
