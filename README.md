# Vision Buildaz

This repository is organized as a two-folder monorepo:

```text
frontend/  React + Vite website
backend/   NestJS + TypeScript API and Supabase migration
```

Deploy the frontend with `frontend` as the host root directory. Deploy the API on Render with `backend` as the service root directory; [`backend/render.yaml`](backend/render.yaml) is ready for that setup.

For local development, run commands from the relevant folder:

```bash
cd frontend && npm run dev
cd backend && npm run start:dev
```

Backend setup, Supabase SQL, and deployment instructions are in [`backend/README.md`](backend/README.md).
