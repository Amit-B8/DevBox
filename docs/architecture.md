# DevBox Architecture

DevBox is a static-first web application built with Next.js App Router, React, TypeScript, and Tailwind CSS. All tools execute client-side in the user's browser and deploy as static assets to Cloudflare Pages (`https://devbox-bem.pages.dev/`).

## High-Level Design

```mermaid
flowchart LR
  User["User Browser"] --> Pages["Static HTML/JS/CSS (Cloudflare Pages / out/)"]
  Pages --> Home["Homepage Dashboard (src/app/page.tsx)"]
  Pages --> Hubs["Category Hubs (/engineering, /mathematics, /medical, /finance, /creative, /research, /utilities)"]
  Pages --> Tools["Tool Routes (32 Tools across 9 Disciplines)"]
  Home --> Registry["Tool Registry (src/data/tools.ts)"]
  Tools --> Registry
  Tools --> BrowserAPIs["Client Processing (Canvas, pdf-lib, fflate, Web Crypto, Web Audio, localStorage)"]
```

## Core Layers

### 1. Application Shell and Routing (`src/app/`)

- **Static Export (`next.config.ts`)**: Configured with `output: 'export'`, `trailingSlash: true`, and `images: { unoptimized: true }` so every route compiles to static files under `out/`. The `build` script runs `next build --webpack` because Next.js 16's default Turbopack PostCSS loader worker communicates over loopback TCP, which fails with `EACCES` in restricted Windows environments, whereas Webpack builds the identical static export reliably.
- **Root Layout (`src/app/layout.tsx`)**: Provides the global `Skip to main content` link, JSON-LD structured data (`Organization` and `WebSite`), persistent `ToolActions` bar on tool pages, `RecentToolsTracker`, footer links, and `SoundSettings`.
- **Homepage (`src/app/page.tsx`)**: Client dashboard with a non-sticky top heading (`DevBox` + `<h1>`), a compact sticky search and filtering bar (`#tool-search` with `Ctrl+K` / `/` shortcut, URL `?q=` sync via `useSearchQuery`, category section pills, and a `Show favorites only` pill toggle), an overview summary, a `"Browse tools"` row with a collapsed-by-default expandable `Recently used` panel (`src/components/RecentTools.tsx`), pinned Favorites, and 5 collapsible tool sections (`General`, `Engineering`, `Mathematics`, `Medical`, `Finance`). Search results are ranked by relevance (`getToolMatchScore`) in `src/lib/tool-search.ts` without a separate alphabetical sort control.
- **Category Hubs & Tool Pages**: 46 page routes total—the homepage (`/`), 7 category hub routes (`/engineering`, `/mathematics`, `/medical`, `/finance`, `/creative`, `/research`, `/utilities`), 34 tool routes (32 registered in `src/data/tools.ts`, plus `/mathematics/derivative-integral` and `/mathematics/matrix-math`), and 4 informational routes (`/about`, `/privacy-policy`, `/terms`, `/contact`)—alongside `not-found.tsx`, `robots.txt`, and `sitemap.xml`.
- **SEO Metadata (`src/lib/site.ts`, `src/app/sitemap.ts`, `src/app/robots.ts`)**: Server pages and route `layout.tsx` files export per-route `metadata` with canonical trailing-slash URLs, OpenGraph tags, and Twitter summaries. `sitemap.ts` and `robots.ts` use `export const dynamic = 'force-static'`.

### 2. Tool Registry (`src/data/tools.ts`)

`src/data/tools.ts` is the central source of truth for tool metadata:

- `tools`: Defines each tool's `id`, `name`, `description`, `discipline`, optional `subcategory`, `href`, and Lucide icon.
- `disciplineHubs`: Defines the 7 category hubs and descriptions.
- Helper functions (`getToolsByDiscipline`, `getDisciplinesWithTools`, `formatToolCount`) power hub pages, search indexing, `RelatedTools`, `RecentTools`, and `ToolActions`.

### 3. Shared UI Components (`src/components/`)

- **Navigation & Preferences**: `ToolCard`, `ToolActions` (favoriting and copy-link bar), `RecentTools` (collapsed-by-default expandable panel under `"Browse tools"`) / `RecentToolsTracker`, `SoundSettings` (in the footer), `useSearchQuery`, and `useStoredToolIds` (`useSyncExternalStore` backed by `localStorage` with an in-memory fallback when storage is blocked).
- **Output Actions**: `CopyButton` (Clipboard API with manual select fallback) and `DownloadTextButton` (client Blob download with delayed `URL.revokeObjectURL`).
- **File Tool Suite (`src/components/file-tools/`)**:
  - `FileToolPage`: Shared layout, usage steps, compatibility notes, privacy disclosure, FAQs, and `RelatedTools`.
  - `FileDropzone`: Drag-and-drop and `<input type="file">` trigger.
  - `PdfSplitter`, `ImagesToPdf`, `ImageProcessor`: Interactive file tools backed by `useFileTask` (race-safe generation token cancellation) and `useObjectUrls` (automatic object URL lifecycle cleanup).

### 4. Browser-Local Processing (`src/lib/`)

No user files or calculator inputs are transmitted to a backend API:

- **PDF Tools (`src/lib/pdf-files.ts`, `src/app/research/pdf-combiner/page.tsx`)**: Lazy-loads `pdf-lib` and `fflate` on demand via dynamic `import()` so initial page bundles remain small. Validates `%PDF-` headers, page limits, and output size limits.
- **Image Tools (`src/lib/browser-images.ts`)**: Validates image magic bytes (`JPEG`, `PNG`, `WebP`) rather than trusting file extensions, decodes via `HTMLImageElement.decode()`, resizes/re-encodes via HTML5 `<canvas>`, and resets canvas dimensions after encoding.
- **Calculators & Parsers (`src/lib/math-tools.ts`, `src/lib/calculator-validation.ts`, `src/lib/bitwise.ts`, `src/lib/csv.ts`, `src/app/finance/calculations.ts`)**: Pure TypeScript functions with explicit finite-number, boundary, and overflow checks.
- **Code/Text Editors & Tool Persistence**: `JSON ⇄ Markdown` lazy-loads `@monaco-editor/react` (`ssr: false`), which fetches Monaco editor assets from an external CDN (`cdn.jsdelivr.net`) by default. `JSON ⇄ Markdown`, `Base Converter`, and `Subscription Tracker` also store their editor/converter/subscription entries in browser `localStorage`.
- **Randomness & Audio**: `Password Generator` uses `crypto.getRandomValues` with rejection sampling to avoid modulo bias. Optional UI sound cues (`src/lib/ui-sounds.ts`) use the Web Audio API (`AudioContext`) and are off by default.

## Deployment Model

- **Target Host**: Cloudflare Pages serving the static `out/` directory generated by `npm run build`.
- **No Server Runtime**: This branch does not include or require Node.js runtime servers, server actions, authentication, PostgreSQL, or Docker in production. (An experimental backend/database effort exists on a separate branch and is intentionally kept out of this static deployment.)

## Testing and Continuous Integration

- **Unit & Logic Tests (`scripts/`)**:
  - `npm run test:file-tools` (`scripts/test-file-tools.mjs`): Tests page range parsing, dimension fitting, PDF page layout math, magic-byte image detection, PDF extraction, ZIP splitting, cancellation, and invalid/encrypted PDF errors.
  - `npm run test:experience` (`scripts/test-experience.mjs`, `scripts/test-ui-state.mjs`): Tests search scoring/relevance, 32-bit bitwise logic, Thermal/ROI/Visual Acuity input validation, `localStorage` fallback behavior, and Web Audio sound cancellation/cleanup.
  - `node scripts/test-csv.mjs`: Tests RFC-style CSV parsing, BOM handling, quoted newlines/escapes, and prototype-key safety.
- **Browser End-to-End Tests (`tests/e2e/devbox.spec.ts`)**:
  - `npm run test:e2e` runs Playwright against the built static `out/` directory served by `scripts/serve-static.mjs`, verifying sticky search/filters, persistent Favorites, `Show favorites only`, collapsible Recently Used tools, `Ctrl+K` focus, calculators, Password Generator, PDF Combiner/Splitter downloads, Image Converter output bytes, and `375px` mobile layouts.
- **CI (`.github/workflows/ci.yml`)**:
  - Runs on pull requests and pushes to `main` using Node.js 22: `npm ci`, `npm run lint`, `npm run typecheck`, unit tests, `npm run build`, and Playwright tests.
