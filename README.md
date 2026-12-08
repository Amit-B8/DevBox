# DevBox

DevBox is a free, browser-based online toolbox built for everyday tasks, school, work, and specialized fields including engineering, healthcare, mathematics, finance, and software development.

- **Live Website:** https://devbox-bem.pages.dev/
- **Repository:** https://github.com/Amit-B8/DevBox

## Main Features

DevBox features **32 registered tools** in [src/data/tools.ts](src/data/tools.ts) across **7 category hubs** and **9 disciplines** (plus `Derivative & Integral Explorer` and `Matrix Math Tool` under `/mathematics`), with a sticky search (`Ctrl+K` / `/`) and category filter bar, a `Show favorites only` toggle, collapsible `Recently used` shortcuts, and persistent Favorites saved in your browser.

- **General Utilities (`/utilities`)**: Text Analyzer, Image Converter (JPG, PNG, WebP), Image Compressor, Secure Password Generator, and Data Anonymizer.
- **Research & Academic (`/research`)**: PDF Combiner, PDF Splitter (page extraction and split-all ZIP export), and JPG to PDF Converter.
- **Engineering (`/engineering`)**:
  - *Computer Science*: JWT Inspector, JSON ⇄ Markdown Converter, CSV to JSON Converter, and Base Converter.
  - *Electrical & Embedded*: Bitwise Calculator, Logic Gate Simulator, and 4-Band Resistor Color Decoder.
  - *Mechanical & Aerospace*: Engineering Unit Converter and Thermal Calculator.
- **Mathematics (`/mathematics`)**: Basic Calculator, Percentage Calculator, Quadratic Equation Solver, Statistics Calculator, Derivative & Integral Explorer, and 2×2 Matrix Math Tool.
- **Medical Reference (`/medical`)**: Visual Acuity Converter (Snellen / LogMAR), IOL Power & Focal Length Estimator, IV Drip Rate Calculator, and Body Surface Area (BSA) Calculator.
- **Finance (`/finance`)**: Mortgage Calculator, Loan Calculator, Compound Interest Calculator, ROI Calculator, Student Budget Calculator, and Subscription Tracker.
- **Creative (`/creative`)**: HEX / RGB Color Converter.

## Screenshots

### Desktop Homepage
![DevBox Desktop Homepage](docs/screenshots/homepage-desktop.png)

### Resistor Color Decoder
![Resistor Color Decoder](docs/screenshots/resistor-decoder.png)

### PDF Splitter
![PDF Splitter](docs/screenshots/pdf-splitter.png)

### Mobile Layout (375px)
![DevBox Mobile Homepage](docs/screenshots/homepage-mobile.png)

## Technology Stack

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router with static export `output: 'export'`)
- **UI & Language:** React 19, TypeScript, Tailwind CSS v4, and Lucide icons
- **Browser-Local Processing:**
  - `pdf-lib` and `fflate` for client-side PDF merging, page extraction, and ZIP packaging
  - HTML5 `<canvas>` and `Image.decode()` for image format conversion, resizing, and compression
  - `@monaco-editor/react` (dynamically loaded) for JSON and Markdown editing
  - Web Crypto API (`crypto.getRandomValues`) for password generation
  - `localStorage` for Favorites, Recently Used tools, and optional UI sound preferences
- **Testing & CI:** Node `node:test` unit suites, Playwright end-to-end browser tests, and GitHub Actions
- **Hosting:** Static asset deployment on Cloudflare Pages

## Engineering Highlights

- **Browser-local PDF and image pipelines:** Heavy libraries (`pdf-lib`, `fflate`, `@monaco-editor/react`) are dynamically imported on demand. Image inputs are verified by magic bytes rather than file extensions, and object URLs and canvas buffers are cleaned up after use.
- **Validated calculators and parsers:** Pure TypeScript modules (`src/lib/`, `src/app/finance/calculations.ts`) handle RFC-style CSV parsing, 32-bit signed bitwise operations, quadratic scaling, and loan/mortgage schedules with explicit boundary checks.
- **Search and persistent preferences:** Tokenized multi-word relevance scoring (`src/lib/tool-search.ts`) with URL query sync (`?q=`), `Ctrl+K` / `/` keyboard shortcuts, and `useSyncExternalStore`-backed `localStorage` state with in-memory fallback when storage is unavailable.
- **Per-route SEO and static export compatibility:** All page routes (homepage, category hubs, tool pages, and informational pages) emit unique `<title>`, meta description, trailing-slash canonical URLs, OpenGraph tags, `sitemap.xml`, and `robots.txt` into `out/`.
- **Automated unit + browser testing:** Node unit tests verify core logic, while Playwright runs real browser checks against the exported `out/` directory (including file uploads, download byte verification, Favorites persistence, and `375px` mobile overflow checks).

## Local Development

### Prerequisites

- Node.js 20.9.0+ (matching Next.js 16 requirements; CI uses Node.js 22)
- npm

### Commands

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:3000)
npm run dev

# Run ESLint and TypeScript type checking
npm run lint
npm run typecheck

# Run Node unit tests
npm run test:file-tools
npm run test:experience
node scripts/test-csv.mjs

# Build static export into out/
npm run build

# Run Playwright browser tests against out/
# (First time on a clean machine without Chrome: npx playwright install chromium)
npm run test:e2e
```

## Build & Deployment (Cloudflare Pages)

DevBox compiles to a fully static site in `out/` (`output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`) and requires no Node.js server, database, or environment secrets at runtime.

- **Build command:** `npm run build` (runs `next build --webpack`)
- **Build output directory:** `out`

> **Why `--webpack`?** Next.js 16's default Turbopack build runs PostCSS/loader workers over a loopback TCP connection, which can fail with `EACCES` in restricted Windows environments. Using `next build --webpack` produces the same static `out/` output reliably across local Windows machines, GitHub Actions, and Cloudflare Pages.

## Project Architecture

```text
src/
├── app/                 # App Router pages, route metadata layouts, sitemap, robots
├── components/          # Shared UI (ToolCard, ToolActions, RecentTools, CopyButton)
│   └── file-tools/      # Dropzone, PdfSplitter, ImagesToPdf, ImageProcessor, useFileTask
├── data/tools.ts        # Central registry of all 32 tools and 7 category hubs
└── lib/                 # Search, PDF/image helpers, math/bitwise/CSV engines, site metadata
scripts/                 # Unit tests (test-file-tools, test-experience, test-ui-state, test-csv) & static server
tests/e2e/               # Playwright browser tests
docs/                    # Architecture documentation (docs/architecture.md) and screenshots
.github/workflows/ci.yml # GitHub Actions CI pipeline
```

For a deeper overview of routing, client-side processing, and CI, see [docs/architecture.md](docs/architecture.md).

## GitHub Actions CI

Pull requests and pushes targeting `main` run [`.github/workflows/ci.yml`](.github/workflows/ci.yml), which executes `npm ci`, `npm run lint`, `npm run typecheck`, unit tests, `npm run build`, and Playwright browser tests. You can inspect run logs and failure artifacts (`playwright-report`) under the **Actions** tab on GitHub.

## Privacy

All calculators, text utilities, PDF operations, and image conversions run locally in your browser without a DevBox backend or user-account database.

- **Browser `localStorage`:** Preferences and saved entries stay in your browser (`devbox-favorite-tools`, up to 6 tool IDs in `devbox-recent-tools`, `devbox-ui-sounds`, `Base Converter` values, `JSON ⇄ Markdown` editor text/mode, and `Subscription Tracker` items) and can be cleared in the UI or browser settings.
- **External assets:** `JSON ⇄ Markdown` uses `@monaco-editor/react`, which loads Monaco editor scripts and assets from an external CDN (`cdn.jsdelivr.net`) by default when you open that tool.

## Ongoing Development

DevBox is actively maintained as a static browser toolbox. A separate experimental branch exploring backend/database features exists independently and is not part of the deployed static application on this branch.

## License

No `LICENSE` file is currently included in this repository. All repository rights remain with the project author unless a license file is added.
