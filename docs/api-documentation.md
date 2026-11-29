# DocumentHub — REST API Reference

Base URL (local): `http://localhost:8000`

## System & Auth
- `GET /health` — Service health & version check (exempt from rate limiting).
- `GET /api/v1/auth/me` — Returns authenticated user info or `{"mode": "guest"}`.
- `POST /api/v1/uploads/validate` — Validates extension, MIME, streaming size, and magic bytes.

## Core PDF Engine (`/api/v1/pdf`)
- `POST /api/v1/pdf/merge` — Merge 2+ PDFs (`files`).
- `POST /api/v1/pdf/split` — Split by semicolon ranges (`1-2;3-4`) -> ZIP.
- `POST /api/v1/pdf/extract` — Extract selected pages (`1,3-4`).
- `POST /api/v1/pdf/delete` — Delete selected pages.
- `POST /api/v1/pdf/rearrange` — Reorder pages (`3,1,2`).
- `POST /api/v1/pdf/rotate` — Rotate pages (`90`, `180`, `270`).
- `POST /api/v1/pdf/compress` — Compress PDF streams.
- `POST /api/v1/pdf/to-images` — Render pages to PNG/JPG -> ZIP.
- `POST /api/v1/pdf/protect` — AES-256 password-protect PDF.
- `POST /api/v1/pdf/unlock` — Decrypt PDF with user-supplied password.

## Word & Document Conversion (`/api/v1/word`, `/api/v1/convert`)
- `POST /api/v1/word/merge` — Merge 2+ `.docx` files.
- `POST /api/v1/word/generate` — Generate `.docx` from title + text.
- `POST /api/v1/convert/docx-to-pdf` — LibreOffice headless conversion.
- `POST /api/v1/convert/pdf-to-docx` — Reconstruct digital PDF to `.docx`.
- `POST /api/v1/convert/docx-to-txt` — Extract text & tables from `.docx`.
- `POST /api/v1/convert/docx-to-html` — Semantic HTML via Mammoth.
- `POST /api/v1/convert/txt-to-docx` — Plain text to `.docx`.
- `POST /api/v1/convert/txt-to-pdf` — Plain text to A4 PDF.
- `POST /api/v1/convert/images-to-pdf` — Combine PNG/JPG images into PDF.

## OCR Studio (`/api/v1/ocr`)
- `POST /api/v1/ocr/extract` — OpenCV preprocessing + Tesseract OCR + confidence scores.
- `POST /api/v1/ocr/export` — Export reviewed OCR text to `.txt` or `.docx`.
- `POST /api/v1/ocr/searchable-pdf` — Generate multi-page searchable PDF.

## Independent AI Assistant (`/api/v1/ai`)
- `GET /api/v1/ai/status` — Active provider, quota remaining, and privacy disclosure.
- `POST /api/v1/ai/summarize` — Summarize text.
- `POST /api/v1/ai/classify` — Classify document category.
- `POST /api/v1/ai/extract` — Extract entities, dates, and amounts.
- `POST /api/v1/ai/suggest-filename` — Suggest descriptive filenames.
- `POST /api/v1/ai/compare` — Compare two documents.
- `POST /api/v1/ai/suggest-order` — Recommend merge order.

## Smart Document Workflows (`/api/v1/workflows`)
- `POST /api/v1/workflows/analyze` — Normalize mixed uploads & optionally suggest AI categories/order.
- `POST /api/v1/workflows/build` — Start background merge job (`202 Accepted` -> `job_id`).
- `GET /api/v1/workflows/jobs/{job_id}` — Poll job progress (`0–100%`).
- `GET /api/v1/workflows/jobs/{job_id}/download` — Download final merged PDF (auto-cleans payload).
