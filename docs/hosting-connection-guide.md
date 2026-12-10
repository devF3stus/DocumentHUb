# DocumentHub — Step-by-Step Hosting & Connection Guide

This guide walks you through connecting **GitHub**, **Supabase**, **OpenRouter**, **Render**, and **Vercel** so your DocumentHub platform runs live on the internet.

---

## Before You Start: Merge Your Code into `main` on GitHub

Render and Vercel deploy from your `main` branch. Before connecting them:
1. Open your GitHub repository: `https://github.com/devF3stus/DocumentHUb`
2. Open and merge any remaining phase Pull Requests (`phase-4` through `phase-9`) into `main`.
3. Confirm that `main` now contains `backend/`, `frontend/`, `supabase/`, and `render.yaml`.

---

## Step 1: Connect Supabase (Database, Auth & Private Storage)

1. Go to [https://supabase.com](https://supabase.com) and create a **free project** (e.g., `documenthub`).
2. Wait ~2 minutes for the PostgreSQL database to finish provisioning.
3. In the left sidebar, click **SQL Editor** -> **New query**.
4. Open [001_initial_schema.sql](file:///c:/Users/Administrator/Desktop/code%20projects/my_projects/documenthub/supabase/migrations/001_initial_schema.sql) from this repo, paste its entire contents into the SQL Editor, and click **Run**.
5. Verify it worked:
   - **Table Editor:** You should see `profiles` and `processing_jobs`.
   - **Storage:** You should see a bucket named `documents` with **Public** turned **OFF**.
6. Go to **Project Settings -> API** and copy these 3 values into a temporary notepad (never commit them to Git):
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **`anon` `public` key**
   - **`service_role` `secret` key** *(Backend only! Never put this in Vercel.)*

---

## Step 2: Get an OpenRouter API Key (Optional for AI Features)

> DocumentHub's PDF, Word, Conversion, and OCR tools work **100% without AI**. Complete this step if you want the AI Assistant & AI Smart Workflow suggestions enabled.

1. Sign up at [https://openrouter.ai](https://openrouter.ai).
2. Go to **Keys** -> **Create Key** and copy your `sk-or-...` key.

---

## Step 3: Deploy the Backend on Render (Docker)

1. Go to [https://render.com](https://render.com) and sign in with your GitHub account.
2. Click **New +** -> **Web Service** (or **Blueprint** to auto-load `render.yaml`).
3. Select your repository `devF3stus/DocumentHUb` and branch `main`.
4. If configuring manually, use these exact settings:
   - **Language / Runtime:** `Docker`
   - **Dockerfile Path:** `backend/Dockerfile`
   - **Docker Context:** `backend`
   - **Instance Type:** `Free`
   - **Health Check Path:** `/health`
5. Under **Environment Variables**, add:

| Variable | Value |
| :--- | :--- |
| `ENVIRONMENT` | `production` |
| `CORS_ORIGINS` | `http://localhost:3000` *(we will update this to your Vercel URL in Step 5)* |
| `MAX_UPLOAD_SIZE_MB` | `20` |
| `MAX_PDF_PAGES` | `100` |
| `RATE_LIMIT_PER_MINUTE` | `60` |
| `SUPABASE_URL` | Your Supabase Project URL |
| `SUPABASE_ANON_KEY` | Your Supabase `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | Your Supabase `service_role` key |
| `AI_PROVIDER` | `openrouter` *(or `mock` to test without an OpenRouter key)* |
| `OPENROUTER_API_KEY` | Your OpenRouter `sk-or-...` key *(optional)* |
| `OPENROUTER_MODEL` | `meta-llama/llama-3.1-8b-instruct:free` |

6. Click **Create Web Service**. The first Docker build takes ~5–8 minutes because it installs LibreOffice and Tesseract OCR.
7. Once live, copy your Render URL (e.g., `https://documenthub-api.onrender.com`) and test `https://documenthub-api.onrender.com/health` in your browser—you should see `{"status":"ok", ...}`.

---

## Step 4: Deploy the Frontend on Vercel

1. Go to [https://vercel.com](https://vercel.com) and sign in with GitHub.
2. Click **Add New... -> Project** and import `devF3stus/DocumentHUb`.
3. **Important:** Click **Edit** next to **Root Directory** and select **`frontend`**.
4. Leave Framework Preset as **Next.js** and Build Command as `npm run build` (which already uses `next build --webpack`).
5. Expand **Environment Variables** and add:

| Variable | Value |
| :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://documenthub-api.onrender.com` *(your Render URL, **no trailing slash**)* |
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase `anon` key |

6. Click **Deploy**.
7. Once finished, copy your live Vercel URL (e.g., `https://documenthub.vercel.app`).

---

## Step 5: Connect Vercel & Render (Update `CORS_ORIGINS`)

1. Go back to your **Render** dashboard -> your `documenthub-api` service -> **Environment**.
2. Update `CORS_ORIGINS` to your exact Vercel URL (**no trailing slash**):
   ```text
   https://documenthub.vercel.app
   ```
   *(If you later add a custom domain, separate multiple URLs with commas: `https://documenthub.vercel.app,https://yourdomain.com`)*
3. Save changes—Render will redeploy automatically (~30 seconds).

---

## Step 6: Verify Everything Works Live

Open your Vercel URL in a browser and check each item:
1. **Backend API Connection card:** Should show **Connected (OK)** (if Render was asleep on the free tier, wait ~40 seconds and click **Re-check**).
2. **Secure File Upload Validator:** Upload a real `.pdf` (passes) and a `.exe` renamed to `.pdf` (rejected with `400`).
3. **Core PDF Engine:** Merge 2 PDFs and download `merged.pdf`.
4. **Conversion & Word Studio:** Test `DOCX -> PDF` (now powered by LibreOffice inside Render's Docker container!).
5. **OCR Studio:** Upload a scanned `.png` or `.pdf` and extract text (powered by Tesseract inside Render's Docker container!).
6. **AI Assistant & Smart Workflows:** Test Summarize or Smart Workflow.

---

## Quick Troubleshooting

- **Browser shows `Backend Offline` or CORS error in DevTools (`F12`):**
  - Check that `CORS_ORIGINS` on Render matches your exact `https://...vercel.app` URL with **no trailing `/`**.
  - Check that `NEXT_PUBLIC_API_URL` on Vercel has **no trailing `/`**.
- **First request after inactivity is slow (~30–50 seconds):**
  - Normal on Render's free tier (it sleeps after 15 minutes of no traffic).
- **AI endpoints return `503`:**
  - `OPENROUTER_API_KEY` is empty on Render (or set `AI_PROVIDER=mock` to test the UI without a key).
