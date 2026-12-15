# DocumentHub Frontend

Next.js 16 (React 19, TypeScript, Tailwind CSS v4) frontend for DocumentHub.

## Running Locally

```bash
cd frontend
npm install
npm run dev
```

Set `NEXT_PUBLIC_API_URL` in `.env.local` (defaults to `http://localhost:8000`).

To lint and create a production build:

```bash
npm run lint
npm run build
```

## Folder Structure

* `src/app/` — App Router routes (`/`, `/folders`, `/tools`, `/settings`, `/[hub]`, `/[hub]/[tool]`, and dev-only `/dev/components`).
* `src/components/ui/` — Theme-aware primitive UI components using semantic design tokens.
* `src/components/shared/` — Reusable feature components (`ToolPage`, `FileDropzone`, `ResultPanel`, `FileActionsSheet`, `DocumentCard`, `StepIndicator`, `PdfPreview`).
* `src/features/` — Domain modules (`pdf/`, `convert/`, `ocr/`, `ai/`, `workflows/`, `recent/`) and `toolComponents.ts`.
* `src/lib/` — Tool registry (`tools.ts`, `tools.coverage.ts`), client text extraction (`extractText.ts`), EXIF orientation normalization (`imageOrientation.ts`), pending file handoff (`pendingFiles.tsx`), unsaved changes guard (`unsavedChanges.tsx`), and shared hooks (`hooks/`).

## Adding a New Tool

1. Add the tool definition to `TOOLS` in `src/lib/tools.ts` (and its endpoint to `ALL_DOCUMENTED_ENDPOINTS` in `src/lib/tools.coverage.ts`).
2. Create the tool component under `src/features/<hub>/` using `ToolPage`, `FileDropzone`, `useToolRun`, and `ResultPanel`.
3. Register the component in `TOOL_COMPONENTS` in `src/features/toolComponents.ts`.

## Privacy Rules

* Never store file contents, images, or extracted/edited text in `localStorage`, `sessionStorage`, or IndexedDB.
* `RecentProvider` persists only file metadata (`dochub-recent-v1`) when enabled (`dochub-recent-enabled`) and keeps up to 10 files (100 MB max) in an in-memory LRU cache that clears on reload or sign-out.
* `SmartWorkflowFlow` stores only `{ jobId, outputName, startedAt }` in `sessionStorage` (`dochub-workflow-job`) for active 15-minute jobs.
* AI requests store only an anonymous signed guest token (`dochub-guest-token` in `localStorage`) when not signed in, used to enforce personal daily AI limits.
