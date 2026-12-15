# DocumentHub — UI/UX Redesign Blueprint

> **CRITICAL RULE:**
> **Do not remove or change any existing backend logic or operations.**
> All changes in a redesign must happen strictly in `frontend/` (layout, navigation, styling, and component UX). Every existing FastAPI route, security check, and processing service under `backend/` must remain intact and callable with its exact existing request/response contract.

---

## 1. Current State vs. Redesign Goal — COMPLETED

> **Status:** All redesign phases (Phases 1–10, including 6.5 and 7.5) are complete. The legacy single-page layout and `/classic` route have been retired, and all 28 backend-backed tools are served through the Hub & Tool route architecture below.

---

## 2. Complete Sitemap (Every Operation & Its Hub)

Every operation below already exists in `backend/app/api/v1/` and `frontend/src/components/`. None may be dropped.

### Hub 1: Overview & System Status (`/`)
- **Backend Health Check** — `GET /health` (`page.tsx`)
- **Session / Guest Mode Indicator** — `GET /api/v1/auth/me` (`uploads.py` / `lib/supabase.ts`)
- **Quick-Launch Cards** — Links/shortcuts to PDF Hub, Convert & Word Hub, OCR & Scan Hub, AI Assistant Hub, and Smart Workflows Hub
- **Primary "Scan" CTA Button** — Routes directly to **OCR & Scan Hub** (see Section 4)
- **Secure File Upload Validator (Utility / Diagnostics)** — `POST /api/v1/uploads/validate` (`page.tsx`)

### Hub 2: PDF Hub (`/pdf` — `PdfWorkspace.tsx`)
All 10 operations from `backend/app/api/v1/pdf.py`:
1. **Merge PDFs** — `POST /api/v1/pdf/merge`
2. **Split PDF** — `POST /api/v1/pdf/split`
3. **Extract Pages** — `POST /api/v1/pdf/extract`
4. **Delete Pages** — `POST /api/v1/pdf/delete`
5. **Rearrange Pages** — `POST /api/v1/pdf/rearrange`
6. **Rotate Pages** — `POST /api/v1/pdf/rotate`
7. **Compress PDF** — `POST /api/v1/pdf/compress`
8. **PDF to Images (PNG/JPG ZIP)** — `POST /api/v1/pdf/to-images`
9. **Protect PDF (AES-256)** — `POST /api/v1/pdf/protect`
10. **Unlock PDF** — `POST /api/v1/pdf/unlock`

### Hub 3: Convert & Word Hub (`/convert` — `ConversionWorkspace.tsx`)
All 9 operations from `backend/app/api/v1/convert.py`:
1. **DOCX -> PDF** — `POST /api/v1/convert/docx-to-pdf`
2. **PDF -> DOCX** — `POST /api/v1/convert/pdf-to-docx`
3. **DOCX -> TXT** — `POST /api/v1/convert/docx-to-txt`
4. **DOCX -> HTML** — `POST /api/v1/convert/docx-to-html`
5. **TXT -> DOCX** — `POST /api/v1/convert/txt-to-docx`
6. **TXT -> PDF** — `POST /api/v1/convert/txt-to-pdf`
7. **Images (PNG/JPG) -> PDF** — `POST /api/v1/convert/images-to-pdf`
8. **Merge DOCX** — `POST /api/v1/word/merge`
9. **Generate DOCX** — `POST /api/v1/word/generate`

### Hub 4: OCR & Scan Hub (`/ocr` — `OcrWorkspace.tsx`)
All 3 operations from `backend/app/api/v1/ocr.py`:
1. **Extract Text & Confidence** (OpenCV + Tesseract) — `POST /api/v1/ocr/extract`
2. **Export Reviewed Text (TXT / DOCX)** — `POST /api/v1/ocr/export`
3. **Generate Searchable PDF** — `POST /api/v1/ocr/searchable-pdf`

### Hub 5: AI Assistant Hub (`/ai` — `AiAssistantWorkspace.tsx`)
All 7 endpoints from `backend/app/api/v1/ai.py` *(strictly optional; never required for Hubs 2–4)*:
1. **AI Provider Status & Privacy Disclosure** — `GET /api/v1/ai/status`
2. **Summarize Document** — `POST /api/v1/ai/summarize`
3. **Classify Document** — `POST /api/v1/ai/classify`
4. **Extract Information** — `POST /api/v1/ai/extract`
5. **Suggest Filename** — `POST /api/v1/ai/suggest-filename`
6. **Compare 2 Documents** — `POST /api/v1/ai/compare`
7. **Suggest Document Order** — `POST /api/v1/ai/suggest-order`

### Hub 6: Smart Workflows Hub (`/workflows` — `SmartWorkflowWorkspace.tsx`)
All 4 endpoints from `backend/app/api/v1/workflows.py`:
1. **Analyze Mixed Documents** — `POST /api/v1/workflows/analyze`
2. **Build Combined PDF (Background Job)** — `POST /api/v1/workflows/build`
3. **Poll Job Progress** — `GET /api/v1/workflows/jobs/{job_id}`
4. **Download Final PDF** — `GET /api/v1/workflows/jobs/{job_id}/download`

---

## 3. Color Palette & Design Tokens

DocumentHub supports **Light, Dark, and System** themes via `next-themes` (`[data-theme="dark"]` / `:root` CSS variables in `frontend/src/app/globals.css`), using semantic Tailwind tokens (`bg-canvas`, `bg-surface`, `bg-surface-2`, `border-border`, `text-text`, `text-muted`, `bg-primary`, `bg-primary-soft`, `bg-danger-soft`, `bg-success-soft`, `bg-warning-soft`) and hub-specific tint tokens (`hub-pdf`, `hub-convert`, `hub-ocr`, `hub-ai`, `hub-workflows`) for icons and badges only—all primary actions use the single `bg-primary` brand color.

---

## 4. "Scan" Button Rules

The **Scan** button is a signature entry point for students and mobile/desktop users digitizing paper documents. Follow these rules wherever **Scan** appears:

1. **Destination:** Clicking **Scan** routes directly to `/ocr/scan` (`ScanFlow`).
2. **Visibility:** The floating **Scan** button is shown only on Home (`/`), Folders (`/folders`), and the Scan & OCR hub (`/ocr`), and hidden on tool pages, `/tools`, and `/settings`.
3. **Supported Formats & Limits:** Accept `.png,.jpg,.jpeg,.tiff,.tif,.pdf` (up to `10` images per scan, read one at a time, or one multi-page PDF). On touch devices, offer `"Take a photo"` (`capture="environment"`) and `"Add another page"`; EXIF orientation is baked in on add for JPG/PNG.
4. **Default Settings:** Default **OpenCV Preprocessing** (`preprocess`) to `true` and **Language** to `eng`, while keeping both user-editable.
5. **Human-in-the-Loop Review:** Always display the **side-by-side** original preview and **editable** per-page text box with the **Confidence (%)** badge before exporting `.docx`, `.pdf`, `.txt`, or **Searchable PDF**.
6. **Privacy & Unsaved Edits:** Never store scanned images or extracted text in browser storage; warn via `UnsavedChangesProvider` (in-page confirmation + `beforeunload`) when leaving with unsaved work.

---

## 5. Client-Side Recent Documents & AI Text Extraction

* **Recent Documents (`RecentProvider`):** Client-side only (no backend document list endpoint). Up to `30` metadata entries are stored in `localStorage` (`dochub-recent-v1`) when enabled (`dochub-recent-enabled`), while up to `10` files (`100 MB` max) are kept in an in-memory LRU cache (`hasFile: false` after reload, prompting re-upload). No file contents, images, or extracted text are ever persisted.
* **AI Document Input (`extractDocumentText`):** Backend AI endpoints accept JSON text only. Plain `.txt` and digital `.pdf` files are read locally in the browser (`pdfjs-dist` checks per-page character counts and flags scanned pages for OCR). Server-assisted extraction (`.docx` via DOCX → TXT, images/scanned PDFs via OCR) runs only when the user explicitly clicks **Read this document** or **Read with OCR**. AI usage quotas are enforced per signed-in user (`Authorization: Bearer`) and per guest (`X-Guest-Token` + IP backstop) with a server-wide cap, resetting at midnight `Africa/Nairobi` (EAT).
