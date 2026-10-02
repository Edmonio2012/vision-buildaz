# Vision Buildaz API

The NestJS + TypeScript backend for the Vision Buildaz website. It lives in the `backend/` folder of the Vision Buildaz monorepo.

```
vision-buildaz/
├── frontend/          # React/Vite website
└── backend/           # this NestJS API
```

The folders share one GitHub repository but deploy independently: configure the frontend host with `frontend` as its root directory, and configure Render with `backend` as its root directory. The frontend uses the API's public URL through `VITE_API_URL`.

## What is built now

This first backend foundation includes:

- a secure, versioned CMS for editable page content (draft, publish, and restore);
- an administrator-only image library backed by private Supabase Storage;
- protected administrator authentication using Supabase access tokens and an `admin` role;
- contact and booking intake endpoints; and
- liveness and database-readiness endpoints for Render.

The visual editor itself still needs to be connected into the React admin screens after Supabase Auth and the API URL are available. It will use these endpoints rather than browser-visible admin credentials.

The existing classroom content and progress are currently stored only in each browser's local storage. Before converting that feature to the next Classroom API module, use the current admin **Export data** action to preserve any unpublished course edits. The export will be used to seed the course/lesson/progress migration while preserving the current course route IDs.

## API routes

All routes below have the `/api` prefix.

| Route | Purpose |
| --- | --- |
| `GET /health` | Lightweight service liveness check. |
| `GET /health/ready` | Confirms the service can reach the required Supabase schema; used by Render. |
| `GET /site/:slug` | Returns a published CMS page. |
| `GET /assets/:assetId` | Redirects to a short-lived private image URL. |
| `POST /forms/contact` | Saves a public contact submission. |
| `POST /forms/booking` | Saves a public booking request. |
| `GET /admin/site/:slug` | Retrieves an admin draft. Requires an admin bearer token. |
| `PUT /admin/site/:slug` | Saves a draft and revision. Requires an admin bearer token. |
| `POST /admin/site/:slug/publish` | Publishes a saved draft. Requires an admin bearer token. |
| `GET /admin/site/:slug/revisions` | Lists revisions. Requires an admin bearer token. |
| `POST /admin/site/:slug/revisions/:revisionId/restore` | Restores a revision into a new draft. Requires an admin bearer token. |
| `GET`, `POST /admin/assets` | Lists or uploads CMS images. Requires an admin bearer token. |
| `DELETE /admin/assets/:assetId` | Removes a CMS image. Requires an admin bearer token. |

## Repository workflow

Commit and push the monorepo from its root:

```bash
cd "/path/to/vision-buildaz"
git add frontend backend README.md
git commit -m "Add NestJS backend"
git push
```

Do not create a nested Git repository inside `backend/`; the existing top-level repository tracks both folders.

## Environment configuration

Copy `.env.example` to `.env` for local development and fill in the Supabase values. `.env` is ignored by Git.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode (`development` locally, `production` on Render). |
| `PORT` | Local port. On Render, the platform supplies this value automatically. |
| `CORS_ORIGINS` | Required comma-separated list of allowed frontend origins, with no trailing slash. |
| `CORS_ORIGIN` | Legacy single-origin fallback. Use only if `CORS_ORIGINS` is unset. |
| `PUBLIC_API_ORIGIN` | Optional public API origin for generated asset links. Locally use `http://localhost:3000`; Render automatically uses its `RENDER_EXTERNAL_URL` when this is unset. Set it only for an API custom domain. |
| `SUPABASE_URL` | Project URL from Supabase **Settings → API**. |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key used by NestJS. Never put this in frontend code, `VITE_*` variables, screenshots, or Git. |

For local development, `CORS_ORIGINS=http://localhost:5173` is already provided in `.env.example`. In Render, use the actual deployed website origin, such as `https://www.example.com`, and include any other trusted frontend origin as a comma-separated value.

## Supabase setup and database migration

1. Create a Supabase project owned by the client account.
2. In **Settings → API**, copy the Project URL and `service_role` key into the API's local `.env` (and later into Render). Do not share the `service_role` key with the frontend.
3. In Supabase, open **SQL Editor → New query**.
4. Open [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) from this repository, paste its complete contents into the editor, and select **Run**.
5. Confirm the query completes before connecting the API. The migration creates the application tables, role profile trigger, security policies, and the private `site-assets` storage bucket.

The migration enables RLS and intentionally provides no browser write policies. The NestJS API uses the service-role key on the server to perform authorized actions; browser users use their Supabase access token with the API instead.

### Create the first administrator

Run the migration first. Then create the owner's login in **Authentication → Users** (or through the finished frontend sign-up flow). Creating the user provisions a `public.profiles` row with the safe default `student` role.

In the SQL Editor, replace the email and run:

```sql
update public.profiles
set role = 'admin'
where email = 'owner@example.com';
```

Sign in with that account. Admin-only API requests must include `Authorization: Bearer <Supabase access token>`; the API verifies the token and requires `profiles.role = 'admin'`.

## Deploy the API to Render

[`render.yaml`](../render.yaml) is a Render Blueprint for the API. It uses the required commands:

```text
Build: npm ci --include=dev && npm run build
Start: npm run start:prod
Health check: /api/health/ready
```

1. Push the Vision Buildaz monorepo to GitHub, including the complete `backend/` directory.
2. In Render, select **New → Blueprint**, connect the Vision Buildaz repository, and use the root-level `render.yaml`. The Blueprint sets `backend` as its root directory. If setting up the service manually, set its Root Directory to `backend`. If the service name is already taken, change `name` in `render.yaml` before creating it.
3. Choose the **Free** plan for the first deployment.
4. When Render prompts for Blueprint variables, enter `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, and `CORS_ORIGINS`. Set `CORS_ORIGINS` to the final website origin(s), for example `https://www.example.com,https://example.com`. Add `GEMINI_API_KEY` in the Render dashboard only if the optional admin AI assistant is needed.
5. Deploy and verify `https://YOUR-RENDER-SERVICE.onrender.com/api/health/ready` returns a successful health response. This confirms both the API and Supabase migration are reachable. `/api/health` remains a lightweight liveness endpoint.
6. Set the frontend host's `VITE_API_URL` to `https://YOUR-RENDER-SERVICE.onrender.com/api`, deploy the frontend, then update `CORS_ORIGINS` if the final frontend domain differs from the temporary value. Redeploy the API after changing environment variables.

Render supplies `PORT`; do not hard-code a public port in Render. The browser-side Supabase key, when the frontend authentication work begins, belongs only in the frontend host's environment and is not part of this API repository.

## Free-tier starting point

Supabase and Render can support the first version with no upfront hosting charge, but the free plans are a launch/testing tier rather than an uptime guarantee:

- Render Free web services spin down after 15 minutes without incoming traffic and can take about a minute to start again. Their local filesystem is ephemeral, so all data and uploads must remain in Supabase rather than on the API server. Free usage also has monthly service, bandwidth, and build limits.
- Supabase Free currently includes 500 MB of database space, 1 GB of Storage, and 50,000 monthly active users; low-activity projects can be paused after roughly a week. It is suitable for the initial site, but should be monitored and upgraded if usage, uptime, backups, or performance needs grow.

Check [Render's free-plan documentation](https://render.com/docs/free) and [Supabase pricing](https://supabase.com/pricing) before launch because quotas and pricing can change.

## Security checklist

- Commit `.env.example`, never `.env` or any real Supabase key.
- Keep `SUPABASE_SECRET_KEY` only in local API environment files and Render's encrypted environment variables.
- Keep `SUPABASE_ANON_KEY` out of this API's Render configuration; if used in the frontend, expose only that public key through the frontend host's environment settings.
- Use exact HTTPS origins in `CORS_ORIGINS` for production; do not use `*`.
- Rotate the service-role key in Supabase and replace it in Render immediately if it is ever exposed.
