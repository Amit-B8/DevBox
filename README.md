# DevBox

DevBox is a free, browser-based toolbox with 30+ tools for PDFs, images, programming, engineering, mathematics, finance, medical reference, and everyday tasks.

I built it to bring useful tools into one place, with search, category navigation, favorites, and recently used shortcuts. PDF and image processing run directly in the browser without uploading files to a server.

**[Try DevBox](https://devbox-bem.pages.dev/)** · [Source code](https://github.com/Amit-B8/DevBox) · [Architecture](docs/architecture.md)

<img src="docs/screenshots/homepage-desktop.png" alt="DevBox desktop homepage showing search, categories, and tool cards" width="1000">

**Built with:** Next.js 16, React 19, TypeScript 5, Tailwind CSS 4, and Lucide icons. Hosted on Cloudflare Pages.

## What you can do

| Area | Examples |
|---|---|
| PDFs and documents | Merge PDFs, extract selected pages, split pages into a ZIP, and combine images into a PDF |
| Images and design | Convert JPG, PNG, and WebP images, compress and resize images, and convert HEX/RGB colors |
| Programming and data | Convert CSV to JSON, inspect JWT contents, convert number bases, and wrap JSON in Markdown code blocks |
| Engineering | Decode resistor color bands, perform bitwise operations, explore logic gates, and convert engineering units |
| Mathematics | Calculate percentages and statistics, solve quadratic equations, and perform basic arithmetic |
| Finance | Estimate mortgage and loan payments, compound interest, ROI, budgets, and recurring subscription costs |
| Medical reference | Explore visual acuity conversions, IV drip rates, body surface area, and an educational IOL estimate |
| Everyday utilities | Analyze text and generate passwords with configurable character sets and lengths |

Medical tools are for education and reference, not a substitute for clinical judgment. The simplified IOL estimator has not been clinically validated.

Browse the [tool registry](src/data/tools.ts) for the catalog used by search and navigation.

<details>
<summary>More screenshots</summary>

### PDF Splitter

A sample PDF loaded with a page range ready to extract.

<img src="docs/screenshots/pdf-splitter.png" alt="PDF Splitter with a sample document and page selection" width="760">

### Mobile homepage

<img src="docs/screenshots/homepage-mobile.png" alt="DevBox homepage at a 375-pixel mobile viewport" width="240">

</details>

## Engineering choices

- **Browser-local processing.** PDF tools use `pdf-lib` and `fflate`; image tools use browser image decoding and Canvas. PDF and ZIP libraries are dynamically imported, and the Monaco editor component is loaded on demand.
- **File validation and task handling.** File tools check size and page limits, inspect image signatures, and clean up object URLs and canvas buffers. Shared task handling prevents outdated asynchronous results from reappearing after a reset.
- **JSON text preservation.** JSON ⇄ Markdown keeps the original JSON text inside a fenced code block rather than rebuilding it as a table. Tests cover nested values, large numbers, whitespace, and escaping. Markdown tables and arbitrary Markdown documents are not supported.
- **Reusable UI and navigation.** Shared components and a central tool registry support cards, category pages, and related-tool links. Search ranks matches across names, descriptions, and disciplines and supports shareable queries and `Ctrl+K` / `/` shortcuts.
- **Persistent preferences.** Favorites and recent tools use `useSyncExternalStore` with browser storage and an in-memory fallback. Editor drafts use guarded storage access so blocked storage or failed writes do not prevent editing.
- **Tests of actual outputs.** Browser tests upload sample files, inspect generated PDF pages and image bytes, reload saved preferences, and check calculator validation and responsive layouts.

Shared metadata helpers support route titles, canonical URLs, and social previews. The static build also exports `sitemap.xml` and `robots.txt`.

## Local development

Use Node.js 20.9 or newer and npm. CI uses Node.js 22.

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

To build and preview the static export:

```bash
npm run build
node scripts/serve-static.mjs
```

The preview server serves `out/` at http://127.0.0.1:4173 by default.

## Testing and CI

```bash
# Lint and TypeScript
npm run lint
npm run typecheck

# Unit and regression tests
npm run test:file-tools
npm run test:experience
node scripts/test-csv.mjs

# Browser tests against the production export
npm run build
npm run test:e2e -- --workers=2
```

If a supported local Chrome installation is unavailable, install Playwright Chromium first:

```bash
npx playwright install chromium
```

Node tests cover file helpers, parsers, calculations, search, and storage behavior. Playwright checks user workflows against the exported site, including downloads, draft restoration, input errors, and layouts from mobile to ultrawide screens.

[GitHub Actions](.github/workflows/ci.yml) runs `npm ci`, lint, type checking, unit tests, the production build, and browser tests for pull requests targeting `main` and pushes to `main`. Failed runs upload a Playwright report.

## Project structure

```text
src/
├── app/                 # Pages, route metadata, and calculator interfaces
├── components/          # Shared navigation, controls, and file-tool UI
├── data/tools.ts        # Tool registry and category metadata
└── lib/                 # Processing helpers, parsers, validation, and search
scripts/                 # Unit tests and static preview server
tests/e2e/               # Playwright browser tests
docs/                    # Architecture notes and screenshots
.github/workflows/       # Continuous integration
```

See [docs/architecture.md](docs/architecture.md) for more detail.

## Deployment and privacy

Cloudflare Pages serves the static `out/` directory:

- **Build command:** `npm run build` (`next build --webpack`)
- **Output directory:** `out`
- **Production server runtime or database:** Not required

The build uses Webpack to avoid loopback worker permission issues encountered with Turbopack in the local Windows environment.

Files and calculator inputs are processed in the browser. Favorites, recent tools, sound preferences, editor drafts, Base Converter values, and Subscription Tracker entries use browser `localStorage`. Saved data can be cleared through the relevant controls or browser settings.

The JSON ⇄ Markdown editor loads Monaco scripts and assets from jsDelivr (`cdn.jsdelivr.net`) by default. Local processing does not mean the application works entirely offline or makes no external network requests.

## License

The repository does not currently include a `LICENSE` file. Third-party dependencies retain their respective licenses.
