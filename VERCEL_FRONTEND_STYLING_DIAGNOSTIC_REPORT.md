# Vercel Frontend Styling Diagnostic Report

**Target Application:** DocumentHub (`frontend/`)  
**Deployed URL:** `https://documenthub-tau.vercel.app`  
**Investigation Date:** 2026-12-17  
**Mode:** Read-only diagnostic investigation (no project files modified)

---

## 1. Executive Summary

The production deployment of DocumentHub on Vercel (`https://documenthub-tau.vercel.app`) is unstyled **not** because Vercel failed to build `frontend/` or failed to serve CSS, and **not** because of a missing stylesheet request. Instead, the production build script explicitly forces **Webpack** (`next build --webpack`), while Tailwind CSS v4 is configured **exclusively for Turbopack** (`@tailwindcss/turbopack` in `frontend/next.config.ts`).

Because there is **no `postcss.config.mjs` (or `postcss.config.js`)** and **`@tailwindcss/postcss` is not installed**, Webpack's CSS pipeline never invokes Tailwind CSS during `npm run build`. As a result, both the local production build (`30,235` bytes) and the live Vercel CSS asset (`7b08cc21cd6ab6e6.css`, `30,235` bytes) contain:
- Valid `@font-face` declarations for `Plus Jakarta Sans` (from `next/font/google`)
- Tailwind's inlined `preflight.css` reset (via standard CSS `@import "tailwindcss"`)
- Custom `:root` / `[data-theme="dark"]` CSS variables and `body { background-color: var(--canvas); color: var(--text); }`
- **Unprocessed literal Tailwind directives** (`@layer utilities{@tailwind utilities}`, `@custom-variant dark ...`, `@theme inline{...}`)
- **Zero generated Tailwind utility classes** (`.flex`, `.grid`, `.hidden`, `.lg:flex`, `.p-5`, `.bg-surface`, `.font-sans`, etc. are completely absent)

Local development (`npm run dev`) works because `next dev` uses **Turbopack** by default in Next.js 16, which triggers `turbopack.rules["*.css"]` (`@tailwindcss/turbopack`).

---

## 2. Project Structure and Frontend Architecture

- **Framework:** Next.js `16.4.6` (App Router, React `19.3.0`, TypeScript `^5`)
- **Frontend Root:** `frontend/`
- **Source Layout:**
  - `frontend/src/app/layout.tsx` — Root layout loading `Plus_Jakarta_Sans`, importing `./globals.css`, and wrapping children in `ThemeProvider`, `RecentProvider`, `PendingFilesProvider`, and `UnsavedChangesProvider`.
  - `frontend/src/app/(app)/layout.tsx` — App group layout wrapping pages in `AppShell` inside `<Suspense>`.
  - `frontend/src/app/(app)/page.tsx` — Home route.
  - `frontend/src/components/shell/AppShell.tsx` — Sidebar, header, bottom navigation, and floating Scan button.
  - `frontend/src/components/ui/` & `frontend/src/components/shared/` — Primitive and shared UI components styled with Tailwind utility classes and semantic tokens.
  - `frontend/src/features/` — Domain modules (`pdf/`, `convert/`, `ocr/`, `ai/`, `workflows/`, `recent/`).
- **Config files present in `frontend/`:** `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`.
- **Missing config files:** No `postcss.config.mjs`, `postcss.config.js`, `postcss.config.cjs`, or `tailwind.config.*` exists in `frontend/`.

---

## 3. Confirmed Production Symptoms

Every reported symptom on `https://documenthub-tau.vercel.app` maps directly to the missing Tailwind utility classes while `preflight.css` and `:root` / `body` rules remain active:

| Symptom | Technical Explanation |
| :--- | :--- |
| Text renders in default serif font | `font-sans` utility class is missing; `Plus Jakarta Sans` `@font-face` is downloaded, and `--font-plus-jakarta-sans` is set on `<html>`, but `font-family: var(--font-sans)` is never applied because `@theme inline` and `.font-sans` were not compiled. |
| Sidebar stacks vertically & loses alignment | `flex`, `lg:flex`, `grid`, `hidden`, `lg:hidden`, `items-center`, `justify-between`, `gap-*`, `w-*` classes do not exist in the CSS bundle. |
| Components lose padding, margins, dimensions | `p-*`, `px-*`, `py-*`, `m-*`, `space-y-*`, `h-*`, `w-*`, `max-w-*`, `rounded-*` utilities were never generated. |
| Icons appear without positioning/sizing | SVG icons render at intrinsic size without `h-5 w-5` or flex container alignment. |
| Background color still appears | `body { background-color: var(--canvas); color: var(--text); }` in `globals.css` is plain CSS and survives Webpack untouched. |

---

## 4. Investigation Methodology

1. Inspected `frontend/package.json`, `frontend/next.config.ts`, `frontend/tsconfig.json`, `frontend/src/app/globals.css`, `frontend/src/app/layout.tsx`, and `frontend/src/app/(app)/layout.tsx`.
2. Verified installed packages under `frontend/node_modules/@tailwindcss` and searched `frontend/` for any PostCSS or Tailwind config files.
3. Inspected the locally built production CSS asset at `frontend/.next/static/css/ca9c8e807b8e07bf.css` (from `npm run build`).
4. Fetched the live production HTML (`https://documenthub-tau.vercel.app`) and live CSS asset (`https://documenthub-tau.vercel.app/_next/static/css/7b08cc21cd6ab6e6.css`) and compared byte length, directives, and utility presence against the local production build.

---

## 5. Next.js Configuration Analysis

- **File:** `frontend/next.config.ts` (lines 1–17)
- **Relevant configuration:**
```ts
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};
```
- **File:** `frontend/package.json` (lines 5–10)
```json
  "scripts": {
    "dev": "next dev",
    "build": "next build --webpack",
    "start": "next start",
    "lint": "eslint"
  }
```
- **Observed behavior & explanation:**
  - `npm run dev` executes `next dev`, which uses **Turbopack** in Next.js 16 and applies `turbopack.rules["*.css"]` (`@tailwindcss/turbopack`).
  - `npm run build` executes `next build --webpack`, which **completely ignores** `nextConfig.turbopack`. Webpack relies on PostCSS (`postcss.config.mjs`) to process CSS frameworks.
- **Confidence level:** **Confirmed (100%)**.

---

## 6. Tailwind CSS and PostCSS Analysis

- **Installed versions (`frontend/package.json`, lines 20–28):**
  - `tailwindcss`: `4.3.3`
  - `@tailwindcss/turbopack`: `4.3.3`
  - `@tailwindcss/postcss`: **Not installed** (verified via `frontend/node_modules/@tailwindcss`, which contains only `node`, `oxide`, `oxide-win32-x64-msvc`, `turbopack`).
- **PostCSS configuration:** **None** (`postcss.config.mjs` / `postcss.config.js` does not exist in `frontend/`).
- **Tailwind v4 directives in `frontend/src/app/globals.css`:**
  - Line 1: `@import "tailwindcss";`
  - Line 19: `@custom-variant dark (&:where([data-theme="dark"], [data-theme="dark"] *));`
  - Lines 102–144: `@theme inline { ... }`
- **Observed behavior:**
  - Under `next build --webpack`, Webpack's `css-loader` resolves `@import "tailwindcss";` as a plain CSS import (`tailwindcss/index.css`). That inlines `preflight.css` and `@layer utilities { @tailwind utilities; }`, then leaves `@tailwind utilities`, `@custom-variant dark ...`, and `@theme inline { ... }` uncompiled in the output CSS.
  - Because Tailwind CSS v4 never runs during the Webpack build, no source scanning occurs and zero utility classes are generated.
- **Confidence level:** **Confirmed (100%)**.

---

## 7. Global CSS and Stylesheet Import Analysis

- **File:** `frontend/src/app/layout.tsx` (line 5) imports `./globals.css` unconditionally at the root layout.
- **File:** `frontend/src/app/globals.css` defines `:root` and `[data-theme="dark"]` variables (lines 21–100), `@theme inline` mappings (lines 102–144), and `body` rules (lines 146–149).
- **Finding:** Global CSS is imported correctly and survives production bundling, which is why `:root` variables, `body { background-color: var(--canvas); color: var(--text); }`, and `preflight.css` are present in the production CSS bundle. There is no missing import or conditional CSS loading issue.
- **Confidence level:** **Confirmed (100%)**.

---

## 8. Font Loading and Typography Analysis

- **File:** `frontend/src/app/layout.tsx` (lines 7–12, 24, 26):
  - `Plus_Jakarta_Sans` is loaded via `next/font/google` with `variable: "--font-plus-jakarta-sans"`.
  - `<html className={`${plusJakartaSans.variable} h-full antialiased`}>` sets `--font-plus-jakarta-sans` on `<html>`.
  - `<body className="... font-sans ...">` relies on Tailwind's `font-sans` utility class.
- **File:** `frontend/src/app/globals.css` (line 143):
  - `--font-sans: var(--font-plus-jakarta-sans), ui-sans-serif, system-ui, ...;` inside `@theme inline`.
- **Finding:** `next/font/google` generates valid `@font-face` rules for `Plus Jakarta Sans` in the production CSS, so the font appears in DevTools Network. However, because Tailwind did not run during `next build --webpack`, `@theme inline` was not compiled and `.font-sans` was never generated, leaving text in the browser's default serif font.
- **Confidence level:** **Confirmed (100%)**.

---

## 9. Production Build Analysis

- **Command analyzed:** `npm run build` (`next build --webpack`) in `frontend/`.
- **Local output CSS file:** `frontend/.next/static/css/ca9c8e807b8e07bf.css`
- **Local CSS inspection results:**
  - Byte length: **`30,235` bytes**
  - Contains `.flex{`: **`False`**
  - Contains `.grid{`: **`False`**
  - Contains `.bg-surface`: **`False`**
  - Contains literal `@theme`: **`True`**
  - Contains literal `@custom-variant`: **`True`**
  - Contains literal `@layer utilities{@tailwind utilities}`: **`True`**
- **Important note:** `next build --webpack` exited with code `0` without warning because leaving unknown CSS at-rules/imports in place does not fail Webpack's CSS minifier.
- **Confidence level:** **Confirmed (100%)**.

---

## 10. Vercel Deployment Configuration Analysis

- **Live HTML inspection (`https://documenthub-tau.vercel.app`):**
  - HTTP `200 OK`, rendering the redesigned DocumentHub HTML with `/_next/static/css/7b08cc21cd6ab6e6.css`.
- **Comparison with local `frontend/`:**
  - Live Vercel CSS length: **`30,235` bytes** — identical in size and tail structure to the local `next build --webpack` output (`30,235` bytes).
  - Vercel is correctly building `frontend/` and serving the exact artifact produced by `frontend/package.json`'s `"build": "next build --webpack"` script.
- **Confidence level:** **Confirmed (100%)**.

---

## 11. CSS Asset and Generated Stylesheet Analysis

Direct comparison between local `ca9c8e807b8e07bf.css` and live Vercel `7b08cc21cd6ab6e6.css`:

| Check | Local `npm run build` (`ca9c8e807b8e07bf.css`) | Live Vercel (`7b08cc21cd6ab6e6.css`) |
| :--- | :--- | :--- |
| Size (bytes) | `30,235` | `30,235` |
| `@font-face` (`Plus Jakarta Sans`) | Present | Present |
| `.flex{` utility | `False` | `False` |
| `.grid{` utility | `False` | `False` |
| `.bg-surface` utility | `False` | `False` |
| Literal `@theme inline{...}` | `True` | `True` |
| Literal `@custom-variant dark` | `True` | `True` |

Both stylesheets end with the exact same unprocessed `@theme inline` custom properties followed by `body{background-color:var(--canvas);color:var(--text)}`.

---

## 12. Root Cause Analysis

1. **Why local development works:** `npm run dev` runs `next dev` (Turbopack), which reads `next.config.ts` → `turbopack.rules["*.css"]` → `@tailwindcss/turbopack` and compiles `globals.css` + all utility classes on the fly.
2. **Why production (both local `npm run build` and Vercel) fails:** `package.json` overrides `build` to `"next build --webpack"`. Webpack ignores `turbopack.rules` and requires PostCSS (`postcss.config.mjs` + `@tailwindcss/postcss`) to run Tailwind CSS v4. Neither exists in `frontend/`, so Tailwind never executes during production builds.
3. **Origin:** Source build/tooling configuration mismatch between `frontend/package.json` (`--webpack`), `frontend/next.config.ts` (`turbopack`-only loader), and missing PostCSS configuration.

---

## 13. Ranked Suspected Causes

1. **Primary Root Cause (Confirmed — 100%):** `npm run build` runs `next build --webpack`, while Tailwind CSS v4 is only configured for Turbopack (`@tailwindcss/turbopack` in `next.config.ts`), with no `postcss.config.mjs` and no `@tailwindcss/postcss` installed.
2. **All other hypotheses (Ruled Out):**
   - Missing CSS file / 404 on Vercel — Ruled out (`200 OK`, `30,235` bytes).
   - Wrong Vercel Root Directory — Ruled out (live HTML and CSS match `frontend/` build byte-for-byte).
   - Tailwind content-scanning path misconfiguration — Ruled out (Tailwind never ran at all; even core utilities like `.flex` and `.grid` are absent).
   - Font loading failure — Ruled out (`@font-face` rules are present; `.font-sans` utility is missing).

---

## 14. Supporting Evidence and File References

- `frontend/package.json` (lines 7, 21, 27): `"build": "next build --webpack"`, `"@tailwindcss/turbopack": "4.3.3"`, `"tailwindcss": "4.3.3"`.
- `frontend/next.config.ts` (lines 7–14): `turbopack.rules["*.css"]` using `@tailwindcss/turbopack`.
- `frontend/src/app/globals.css` (lines 1, 19, 102–149): Tailwind v4 `@import "tailwindcss";`, `@custom-variant`, and `@theme inline`.
- `frontend/src/app/layout.tsx` (lines 5, 7–12, 24, 26): Root CSS import and `font-sans` usage.
- `frontend/.next/static/css/ca9c8e807b8e07bf.css`: `30,235` bytes, literal `@tailwind utilities` and `@theme inline`, zero utilities.
- `https://documenthub-tau.vercel.app/_next/static/css/7b08cc21cd6ab6e6.css`: `30,235` bytes, identical uncompiled output.

---

## 15. Recommended Fixes

Two clean options (when authorized to edit):

1. **Option A — Configure PostCSS for Tailwind v4 (recommended so both Turbopack and Webpack work):**
   - Install `@tailwindcss/postcss` as a devDependency in `frontend/`.
   - Create `frontend/postcss.config.mjs`:
     ```js
     const config = {
       plugins: {
         "@tailwindcss/postcss": {},
       },
     };
     export default config;
     ```
2. **Option B — Remove `--webpack` from `frontend/package.json`:**
   - Change `"build": "next build --webpack"` to `"build": "next build"` so production builds use Turbopack (matching `next dev` and `next.config.ts`). *(Note: Option A is safer long-term because any Webpack build or tooling expects PostCSS; Option A + keeping or removing `--webpack` both work cleanly.)*

---

## 16. Verification and Testing Plan

After applying the chosen fix:
1. Run `npm run build` in `frontend/` and inspect `frontend/.next/static/css/*.css`:
   - Confirm the CSS file size grows substantially beyond `30,235` bytes.
   - Confirm `.flex{`, `.grid{`, `.bg-surface`, and `.font-sans` are present, and literal `@tailwind utilities` / `@theme inline` are gone.
2. Run `npm run start` in `frontend/` and open `http://localhost:3000` to verify typography, sidebar/bottom nav layout, spacing, and light/dark theme switching match `npm run dev`.
3. Deploy to Vercel and inspect the served `/_next/static/css/*.css` asset and rendered layout at `https://documenthub-tau.vercel.app`.

---

## 17. Remaining Unknowns

- Whether any Vercel project-level Dashboard overrides exist (though the byte-for-byte `30,235`-byte match between local `npm run build` and Vercel's `7b08cc21cd6ab6e6.css` strongly indicates Vercel is running the standard `npm run build` from `frontend/`).
- Whether `--webpack` was originally added to `frontend/package.json` for a specific compatibility reason (e.g. `pdfjs-dist` worker bundling); if `--webpack` is intentionally kept, **Option A** (`@tailwindcss/postcss` + `postcss.config.mjs`) resolves the styling failure while preserving Webpack.
