# DocumentHub — Production Deployment & Recovery Guide

## 1. Architecture Overview
- **Frontend:** Vercel (`frontend/` Next.js app)
- **Backend API:** Render Docker Web Service (`backend/Dockerfile` with FastAPI, LibreOffice, Tesseract OCR)
- **Database, Auth & Storage:** Supabase (PostgreSQL + RLS + Private `documents` bucket)
- **AI Service:** OpenRouter (via independent `AIProvider` on the backend)

---

## 2. Step 1 — Configure Supabase (Database, Auth & Private Storage)
1. Create a free project on [Supabase](https://supabase.com).
2. Open the **SQL Editor** and run [001_initial_schema.sql](file:///c:/Users/Administrator/Desktop/code%20projects/my_projects/documenthub/supabase/migrations/001_initial_schema.sql).
3. Verify in **Storage** that the `documents` bucket exists and **Public** is toggled **OFF**.
4. Copy your `Project URL`, `anon public` key, and `service_role` secret key (keep `service_role` strictly for Render!).

---

## 3. Step 2 — Deploy Backend on Render
1. Create a new **Web Service** on [Render](https://render.com) connected to `https://github.com/devF3stus/DocumentHUb`.
2. Render can auto-detect `render.yaml`, or set:
   - **Environment:** `Docker`
   - **Dockerfile Path:** `backend/Dockerfile`
   - **Docker Context:** `backend`
   - **Health Check Path:** `/health`
3. Add these **Environment Variables** in Render's dashboard (never commit them to Git):
   - `ENVIRONMENT=production`
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`
   - `SUPABASE_URL=<your-supabase-url>`
   - `SUPABASE_ANON_KEY=<your-anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`
   - `OPENROUTER_API_KEY=<your-openrouter-key>` *(optional; core tools work without it)*
4. After deploy, visit `https://<your-render-service>.onrender.com/health` and confirm `{"status":"ok"}`.

---

## 4. Step 3 — Deploy Frontend on Vercel
1. Import `https://github.com/devF3stus/DocumentHUb` on [Vercel](https://vercel.com).
2. Set **Root Directory** to `frontend`.
3. Add these **Environment Variables** in Vercel:
   - `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`
   - `NEXT_PUBLIC_SUPABASE_URL=<your-supabase-url>`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>`
4. Deploy and copy your final `https://...vercel.app` URL back into Render's `CORS_ORIGINS` variable.

---

## 5. Post-Deployment Verification Checklist
- [ ] `GET /health` returns `200 OK`.
- [ ] Frontend loads over HTTPS and shows **Connected (OK)** with no browser CORS errors.
- [ ] Upload a valid PDF and a spoofed `.exe` renamed to `.pdf` (verify `.exe` is rejected with `400`).
- [ ] Test PDF merge, DOCX -> PDF (LibreOffice), and OCR extraction (Tesseract).
- [ ] Confirm AI features degrade gracefully (`503` or `429`) without breaking PDF/Word/OCR tools.

---

## 6. Monitoring, Costs & Disaster Recovery
- **Monitoring:** Configure a free uptime monitor (e.g., UptimeRobot) to ping `GET /health` every 5–10 minutes if desired (note: Render's free tier has monthly instance-hour limits and spins down after 15 min of inactivity).
- **Database Recovery:** Schema is version-controlled in `supabase/migrations/001_initial_schema.sql`; Supabase provides automated backups on paid plans and SQL dump exports on free tier.
- **Secret Rotation:** If any key is ever suspected exposed, rotate it immediately in Supabase / OpenRouter and update Render's Environment Variables.
