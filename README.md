# ✦ Long-Distance Photobooth

Two friends in different places make one shared 4-frame photo strip.
Person A shoots the left half of each frame and sends a link; Person B shoots the right half next to A's poses; the finished strip "prints" out of a photobooth slot and can be downloaded as a PNG.

Runs entirely on free tiers: **Vercel** (frontend), **Render** (backend), **Supabase** (database + image storage).

```
PhotoBooth/
├── frontend/          Vite + React + TypeScript + Tailwind + React Router  → Vercel
├── backend/           Node + Express + TypeScript + Supabase               → Render
├── supabase/schema.sql   table + bucket SQL
└── render.yaml        Render blueprint for the backend
```

## Features

- **7 looks**: B&W, Normal, Noir, Sepia, Vintage, Vivid, Faded. Photos are stored in color; the look is applied live (CSS) and when the strip is built (pixel math matching the CSS), so it can change anytime.
- **6 templates**: Classic, Noir, Film, Cream, Starry, Blush, all drawn on a canvas. Person A picks look + template; either person can restyle their downloaded copy.
- **Countdown**: 3, 5 or 10 seconds (remembered per device). Keyboard: Space = shoot/continue, R = retake, Esc = cancel.
- **4 layouts**: Strip (4), Single (1), 2×2 (4), 3×3 (9). Person A chooses; B gets the same.
- **22 face props** (hats, ears, glasses, blush, puppy with tongue on open mouth, animated sparkles/hearts/confetti), one per category, tracked with MediaPipe Face Landmarker in the browser (lazy-loaded, free CDN). Burned into the photo.
- **Downloads**: the whole strip (PNG), each frame as its own JPEG, or everything as a .zip.
- **Sounds**: countdown beeps, shutter, stop-and-go printer + chime, synthesized with the Web Audio API (no files). Mute toggle in the header.

## How it works

| Step | Where | What happens |
|---|---|---|
| 1 | `/` | A enters a name, the camera starts, 4 photos with a 3-2-1 countdown each (Retake / Continue). Each photo is center-cropped to 3:4, mirrored and compressed to JPEG (q 0.8, 450×600), in color. |
| 2 | `POST /api/sessions` | A's 4 JPEGs + name are uploaded → stored in the `photos` bucket → row created → `{ id }`. |
| 3 | `/` | "Your half is ready" + share link `/join/:id`. |
| 4 | `/join/:id` | B sees A's poses one at a time and shoots the right half of each frame. |
| 5 | `POST /api/sessions/:id/complete` | B's photos saved; status → `complete` (only once, atomic). |
| 6 | browser | Strip is composed on a canvas (white border, 4 frames, names + date footer), shown with the printing animation, and uploaded via `POST /api/sessions/:id/strip`. |
| 7 | `/join/:id` | Anyone with the link sees the finished strip later. A, waiting on the same link, sees it print automatically (polls every 6 s). |

### API

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/health` | | `{ ok: true }`, used to wake Render |
| POST | `/api/sessions` | multipart: `name`, `photos` ×4, optional `filter`, `template` | → `201 { id }` |
| GET | `/api/sessions/:id` | | → session JSON |
| POST | `/api/sessions/:id/complete` | multipart: `name`, `photos` ×4 | `409` if already complete |
| POST | `/api/sessions/:id/strip` | multipart: `strip` (PNG) | saved once per session |

Validation: JPEG/PNG only (checked by file bytes, not just the header), 2 MB per photo, 8 MB for the strip PNG, names 1–30 chars. Rate limits: 300 API requests / 15 min and 30 uploads / hour per IP. CORS only allows `FRONTEND_URL` (plus `localhost` when not in production).

---

## 1. Supabase setup (free)

1. Sign up at <https://supabase.com> → **New project**. Pick any name, a strong DB password (save it somewhere), and the region closest to you. Wait ~2 min for it to provision.
2. **SQL Editor** → **New query** → paste the contents of [`supabase/schema.sql`](supabase/schema.sql) → **Run**. This creates the `sessions` table *and* the public `photos` bucket.
   - Check it: **Table Editor** shows `sessions`; **Storage** shows `photos` with a "Public" badge.
   - Set up before looks/templates existed? Also run [`supabase/migrations/002_filters_templates.sql`](supabase/migrations/002_filters_templates.sql).
   - If you'd rather create the bucket by hand: **Storage → New bucket** → name `photos` → toggle **Public bucket** ON → Create.
3. Get your keys: **Project Settings** (gear icon) → **API Keys** / **Data API**:
   - **Project URL** → `SUPABASE_URL` (looks like `https://abcdefgh.supabase.co`)
   - **`service_role`** key (under "Legacy API keys", click *Reveal*) **or** a new **Secret key** (`sb_secret_...`) → `SUPABASE_SERVICE_ROLE_KEY`

> ⚠️ The service role key bypasses all security. It only ever goes in the **backend** env (local `.env` / Render). Never in the frontend, never in git.

## 2. Run locally

Requires Node 20+.

```bash
# backend
cd backend
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
# edit .env → SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
npm run dev                   # http://localhost:4000  (check http://localhost:4000/health)

# frontend (second terminal)
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:4000
npm run dev                   # http://localhost:5173
```

The backend prints `[supabase] Connected OK.` on start if the table and bucket are set up correctly.

**Test the full flow:** open <http://localhost:5173> in a normal window as Person A, shoot 4 photos, copy the link. Paste it in an **incognito/private window** as Person B (incognito has its own storage, so the app treats you as a different person). Both windows can use the same webcam (close the other tab's camera if your OS complains it's busy).

> Camera access only works on `https://` or `http://localhost`. Opening `http://192.168.x.x:5173` on your phone **won't** get the camera; test phones on the deployed (HTTPS) site.

## 3. Push to GitHub

```bash
cd PhotoBooth
git init
git add .
git status        # make sure NO .env files are listed (only .env.example)
git commit -m "Long-distance photobooth"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

## 4. Deploy the backend to Render (free)

1. <https://render.com> → sign up with GitHub → **New → Web Service** → connect your repo.
2. Settings:
   | Field | Value |
   |---|---|
   | Root Directory | `backend` |
   | Runtime | Node |
   | Build Command | `npm ci --include=dev && npm run build` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |
   | Health Check Path (Advanced) | `/health` |
3. **Environment Variables**:
   | Key | Value |
   |---|---|
   | `SUPABASE_URL` | your project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | your service role / secret key |
   | `FRONTEND_URL` | `http://localhost:5173` for now; you'll change it after step 5 |
   | `NODE_ENV` | `production` |
   | `NODE_VERSION` | `24` |

   *(Don't set `PORT`; Render provides it.)*
4. **Create Web Service**, wait for "Live", then open `https://<your-service>.onrender.com/health` → `{"ok":true,...}`.

*Alternative:* **New → Blueprint** and pick the repo; `render.yaml` fills in everything and prompts for the three secrets.

## 5. Deploy the frontend to Vercel (free / Hobby)

1. <https://vercel.com> → sign up with GitHub → **Add New → Project** → import the repo.
2. **Root Directory** → `frontend` (click Edit). Framework preset auto-detects **Vite** (build `npm run build`, output `dist`).
3. **Environment Variables**: `VITE_API_URL` = `https://<your-service>.onrender.com` and `VITE_SITE_URL` = your Vercel URL (no trailing slashes). You can set `VITE_SITE_URL` after the first deploy, then redeploy.
4. **Deploy**. Copy the production URL, e.g. `https://your-app.vercel.app`.
5. Back in **Render → Environment**, set `FRONTEND_URL` to that URL (no trailing slash; comma-separate several, e.g. a custom domain too) → **Save, rebuild and deploy**.

`frontend/vercel.json` rewrites every path to `index.html`, so `/join/:id` links work on refresh.

> `VITE_*` vars are baked in at build time. If you change `VITE_API_URL`, **redeploy** on Vercel.

## Env vars: what goes where

| Variable | Where | Example |
|---|---|---|
| `SUPABASE_URL` | backend (`backend/.env`, Render) | `https://abcd.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | backend only (secret!) | `eyJ...` / `sb_secret_...` |
| `FRONTEND_URL` | backend | `http://localhost:5173` / `https://your-app.vercel.app` |
| `PORT` | backend, local only | `4000` |
| `VITE_API_URL` | frontend (`frontend/.env`, Vercel) | `http://localhost:4000` / `https://x.onrender.com` |
| `VITE_SITE_URL` | frontend (`frontend/.env`, Vercel) | `http://localhost:5173` / `https://your-app.vercel.app` (for link-preview images) |

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Browser console: *blocked by CORS policy* | `FRONTEND_URL` on Render doesn't exactly match the site origin (scheme, no trailing slash, `www` or not). Render logs print `[cors] Blocked origin ...` with the exact value to use. Vercel *preview* URLs differ from production: add them comma-separated if needed. |
| "Waking up server…" for ~30–60 s | Render free services sleep after 15 min idle. Normal. Optional: a free uptime pinger (e.g. UptimeRobot, cron-job.org) hitting `/health` every 10 min keeps it awake (uses your 750 free hours/month). |
| "Camera access was blocked" | Allow it in the address-bar site settings, then retry. iPhone: Settings → Safari → Camera. Must be HTTPS. Instagram/Messenger in-app browsers often block the camera: open the link in Safari/Chrome. |
| "Camera is busy" | Another app/tab is using it (Zoom, Teams, the other test window). |
| `413 File too large` | Photos are ~50 KB after compression, so this means a modified client or a huge strip. Limits are in `backend/src/config.ts`. |
| Backend exits: *Missing required env var* | Fill `backend/.env` (local) or Render → Environment. |
| `[supabase] Can't read table "sessions"` | Run `supabase/schema.sql`. Check you used the **service role** key, not the anon key. |
| Images don't load / strip won't build | Bucket must be **public**. |
| `/join/...` 404 on Vercel | Root Directory must be `frontend` so `vercel.json` is picked up. |
| Render build: `tsc: not found` | Build command must include `--include=dev`. |

## Free tier notes

- Supabase free projects **pause after ~1 week of no activity**; restore from the dashboard. 1 GB storage / 500 MB DB is plenty (a session is roughly 0.5–3 MB).
- Strips are public to anyone who has the 10-character link (~1e15 combinations, not guessable in practice), but don't treat them as private.
