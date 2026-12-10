# DocumentHub — UI/UX Redesign Blueprint

> **CRITICAL RULE:**
> **Do not remove or change any existing backend logic or operations.**
> All changes in a redesign must happen strictly in `frontend/` (layout, navigation, styling, and component UX). Every existing FastAPI route, security check, and processing service under `backend/` must remain intact and callable with its exact existing request/response contract.

---

## 1. Current State vs. Redesign Goal

Currently, all DocumentHub tools render stacked vertically on a single page (`frontend/src/app/page.tsx`).  
The goal of this redesign is to organize all existing operations into **focused, easy-to-navigate Hubs** (via top navigation / sidebar / route tabs) while keeping every single backend operation accessible, responsive, and beginner-friendly.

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

DocumentHub uses a high-contrast dark slate base with distinct accent colors per Hub so users always know which workspace they are in:

| Role | Token / Tailwind Class | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **App Canvas** | `bg-slate-950` | `#020617` | Page background |
| **Card Surface** | `bg-slate-900` | `#0f172a` | Workspace cards, panels, modals |
| **Border / Divider** | `border-slate-800` | `#1e293b` | Card borders, subtle dividers |
| **Primary Text** | `text-slate-100` | `#f1f5f9` | Headings and primary labels |
| **Secondary Text** | `text-slate-400` | `#94a3b8` | Helper descriptions and metadata |
| **Brand / Primary** | `bg-sky-600` | `#0284c7` | Primary navigation & active global CTAs |
| **PDF Hub Accent** | `bg-emerald-600` | `#059669` | PDF actions & success badges |
| **Convert & Word Accent** | `bg-violet-600` | `#7c3aed` | Conversion & Word Studio actions |
| **OCR & Scan Accent** | `bg-amber-600` | `#d97706` | **Scan** button & OCR extraction actions |
| **AI Assistant Accent** | `bg-indigo-600` | `#4f46e5` | Optional AI suggestions |
| **Smart Workflow Accent** | `bg-teal-600` | `#0d9488` | Multi-document workflow actions |
| **Error / Rejection** | `text-rose-300` / `bg-rose-950` | `#fda4af` / `#4c0519` | Validation errors, security rejections |

---

## 4. "Scan" Button Rules

The **Scan** button is a signature entry point for students and mobile/desktop users digitizing paper documents. Follow these rules wherever **Scan** appears:

1. **Destination:** Clicking **Scan** must route the user directly to the **OCR & Scan Hub** (`OcrWorkspace`), never to a generic upload modal without OCR controls.
2. **Supported Formats:** Accept `.png,.jpg,.jpeg,.tiff,.tif,.pdf`. On mobile devices, optionally offer a camera capture trigger (`capture="environment"`) alongside standard file picking—never block desktop file selection.
3. **Default Settings:** Default **OpenCV Preprocessing** (`preprocess`) to `true` and **Language** to `eng`, while keeping both user-editable.
4. **Human-in-the-Loop Review:** Always display the **side-by-side** original preview and **editable** extracted text box with the **Confidence (%)** badge before the user exports `.txt`, `.docx`, or a **Searchable PDF**.
5. **Visual Distinction:** Style the **Scan** button with the OCR accent (`amber-600` / `hover:amber-500`) and a clear label (`Scan Document` / `Scan`).
6. **Graceful Error Handling:** If the backend returns `503` (Tesseract unavailable) or `400` (unsupported/corrupted file), display the `detail` message inline without crashing or hiding the other Hubs.
7. **Privacy:** Never store scanned images permanently for guest users; rely on the backend's existing validation and cleanup pipeline.
