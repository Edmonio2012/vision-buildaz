# Vision Buildaz website

The frontend and API are in `frontend/` and `backend/`. The team signs in at `/admin` with its configured Supabase account. The visual editor changes existing words, images, links, and styles. Its image library can replace a picture or a selected container's background. The AI editor supports a selected element, its section or block, or a sample across the page; suggestions are reviewed before applying. The **Sections** tab adds, duplicates, reorders, and hides text, image, and YouTube sections on a selected page and manages a dismissible pop-up. Save a draft and publish it to make changes public.

Sections and the pop-up use the existing CMS document API under the slug `site-extras`; no new database migration is needed. The frontend must have `VITE_API_URL`, `VITE_SUPABASE_URL`, and a browser-safe Supabase publishable key. The backend must be deployed with its Supabase credentials and a CORS origin matching the final frontend domain. See `backend/README.md` for setup.

The currently configured frontend uses a temporary Vercel address. Connecting `visionbuildaz.com` requires access to the frontend hosting project and domain DNS settings. After connecting it, set `VITE_SITE_URL` to the final URL and add that origin to backend `CORS_ORIGINS`.
