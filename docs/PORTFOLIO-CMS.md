# Mobile portfolio CMS — setup, security and operation

The dashboard is implemented at **`/admin`** in the React/Vite portfolio. It manages project case studies and site sections without VS Code.

## Current rollout status

The interface, public data integration and secure schema have been committed. **A dedicated Supabase project named Portfolio CMS has been created and connected through its browser-safe publishable key.** Existing unrelated Supabase projects were not modified. Owner authentication and deployed-site verification remain outstanding.

The public portfolio keeps all eight pre-existing source-controlled project case studies as a fallback until the CMS is configured. CMS entries override only what has been published.

## 1. Verify the dedicated Supabase project

The dedicated project is **Portfolio CMS** (`mwuidtoipgjoxxournfv`). The database migration has already been applied. Do **not** repurpose the Teachers Handbook, CivicLens, FloodGuard or another app database.

The applied [`supabase/portfolio-cms.sql`](../supabase/portfolio-cms.sql) created:

- `portfolio_public` — published content, anonymous read allowed
- `portfolio_drafts` — administrator-only editable drafts
- `portfolio_revisions` — administrator-only revision snapshots
- `portfolio_admins` — explicit allowlist tied to Supabase Auth user IDs
- `portfolio-media` — public-image bucket, admin uploads only (max 5 MB)

All CMS tables use Row Level Security (RLS). Authorization is based on `auth.uid()` and a protected admins table, **never user-editable profile metadata**.

Run a query to verify the four tables and RLS:

```sql
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename like 'portfolio_%';
```

All four rows should have `rowsecurity = true`.

## 2. Create and approve the administrator

In Supabase Dashboard → Authentication → Users, create/invite your owner account with a verified email address and a strong unique password. Configure the portfolio's correct **Site URL** and redirect allowlist in Auth settings. Disable public self-registration if available.

After the user exists, execute this statement in Supabase SQL Editor, **replacing the placeholder only in the private dashboard**:

```sql
insert into public.portfolio_admins(user_id)
select id from auth.users where email = 'YOUR_VERIFIED_ADMIN_EMAIL'
on conflict do nothing;
```

Verify the resulting administrator membership. Never paste passwords, refresh tokens or private keys into source control or chat.

## 3. Configure your Vercel deployment

The source currently contains the browser-safe Supabase URL and publishable key as fallback values. You **may optionally override** them in Vercel Project → Settings → Environment Variables with:

- `VITE_SUPABASE_URL` = dedicated Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` = project's **publishable** key (or legacy anon key if necessary)

Do **not** use `service_role`, `sb_secret_*`, a database password or other privileged credential as a `VITE_` variable. Any `VITE_` value is visible in the browser bundle.

After GitHub builds succeed, verify the latest Vercel deployment is Ready. A Supabase publishable key is deliberately safe for public browser code; **never substitute a service-role or secret key**. If the project's publishable key is rotated, update the fallback or Vercel environment variable and redeploy.

## 4. Edit from your phone

1. Visit `https://indaobanyi.vercel.app/admin`.
2. Sign in using the verified Supabase administrator account.
3. Select a project, or add one with a lowercase project ID.
4. Edit the title, status, descriptions, image and links.
5. Upload a JPEG, PNG, WebP or GIF directly from your smartphone.
6. **Save draft** to keep work private. **Publish** to make it visible on the site.
7. Use **Recent revisions** to load earlier content, then save and republish to restore it.
8. Use **Unpublish** to remove an override. For built-in case studies, the original source-controlled project becomes visible again. To hide an existing project, publish it with **Hide project** checked.

Advanced JSON mode lets you edit the full project object, including arrays such as `technologies`, `metrics`, `highlights` and `engineeringEvidence`.

## Editing site sections

The admin lists Hero, About, Skills, Experience, Certifications, Contact and Announcement. Publishing a section switches that area to a clean managed layout. If no section entry has been published, the existing portfolio design is preserved. Unpublishing restores it.

For portfolio projects, both the homepage showcase and individual case-study pages read published overrides. Existing project URLs and fallback content are retained.

## Safe publishing and rollback

- Publishing writes only to the **public** table; drafts remain protected.
- Editors must be in the explicit allowlist.
- The browser never holds a Supabase secret key.
- Revision history can restore content, but this is not a full database backup.
- Media in the public bucket is **publicly accessible by its URL**. Do not upload private records, IDs, payment documents or confidential certificates.
- Content uses ordinary React text rendering, not arbitrary HTML injection. Only validated URL protocols should be used for external links.

## Verification checklist

- [x] Supabase dedicated project created and healthy.
- [x] Migration applied; all four tables have RLS enabled.
- [ ] Verified owner account explicitly added to `portfolio_admins`.
- [ ] Vercel publishable credentials set; latest deployment is Ready.
- [ ] `/admin` refuses an unknown/unapproved account.
- [ ] Save a draft and confirm it is **not publicly visible**.
- [ ] Publish a test announcement; confirm it appears on the public homepage.
- [ ] Upload an image and confirm it displays publicly.
- [ ] Restore a previous version and confirm rollback.
- [ ] Check GitHub Actions build and browser smoke tests.

**Important:** A successful repository build cannot prove that a remote Supabase project's permissions, Auth configuration or Vercel environment settings are correct. Those must be validated after the project is connected.
