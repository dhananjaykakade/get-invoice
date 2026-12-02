# FEATURE-006 · LaTeX invoice designer

Status **Approved for local development**. Branch `feature/006-latex-invoice-designer`. Implementation commit `e9827b57b18731ebc8fb00099ea75783975e826b`.

## Reviewer workflow

At `/workspace/invoice-designer`, an authenticated agency member can enter invoice details, company and client information, line items, taxes, discounts, payment details and optional logo, signature and stamp images. The preview is rendered from the actual LaTeX output, with page navigation and zoom. The editor uses the installed `docs/DESIGN.md`, Radix controls and the invoice review sheet’s expected and actual values. The save action is in the page header on desktop and mobile.

Owners manage company and layout templates and define versioned client rules. PO checks, approved hours and document requirements produce labeled blockers and warnings. A member can save and download a draft with findings, or reopen a historical version to make corrections. Changes create a new version and leave previous files intact. The source ZIP preserves images under the names used in the TeX and documents the external compiler, packages and fonts it needs.

## Implementation and review

| Area | Changes |
| --- | --- |
| Editor | `src/app/workspace/invoice-designer`, `src/modules/invoices/editor*`, existing workspace links and search. Desktop split pane, stacked phone layout, preview retry, loading placeholders, totals and version downloads. |
| Domain and worker | `src/modules/invoices/{domain,latex,renderer}.ts` and `infra/invoice-renderer`. Eight currencies, minor-unit half-up rounding, bounded structured fields, controlled layouts and font choices, image normalization, PDF validation and preview rasterization. |
| HTTP and storage | `/api/invoices/[...path]`, `src/modules/invoices/{http,repository}.ts`, shared auth body reader and session proxy. Two additive migrations add tenant tables and restricted role access. See [API](../API.md) and [database](../DATABASE.md). |
| Dependencies | Zod `4.6.7` for strict shared input validation, `pg` and its declarations `8.23.1` for transaction and role control, and fflate `0.8.3` for source ZIP assembly. Lockfile diff reviewed. Existing Radix Themes `3.3.0` and icons `1.3.2` were reused. |
| Renderer versions | Debian 13 slim, XeLaTeX and LaTeX Extra TeX Live `2024.20250309`, Poppler `25.03.0-5+deb13u4`, Pillow `11.1.0-5+deb13u4`, Noto core `20201225-2` and Noto CJK `20240730+repack1-1`. Packages stay in the container. |

SQL parameters, explicit membership checks and row policies protect tenant data. Same-origin checks protect cookie-authenticated writes. A transaction-scoped agency lock and unique normalized-content hash serialize duplicate generation. Writes and download access remain private, and request logs exclude invoice contents and renderer diagnostics. The worker disables shell escape, networking and capabilities. It has a nonroot user, a read-only root, bounded temporary storage and resource controls, and no host mounts. Uploaded PNG or JPEG inputs are size-checked and decoded and re-encoded inside the worker. The production npm dependency audit and the renderer image have separate advisory coverage.

## Verification and artifacts

| Check | Result |
| --- | --- |
| `pnpm typecheck` and `pnpm build` | Strict TypeScript and the Next.js production build passed. The Windows sandbox sometimes returned `EPERM` creating `.next` paths. The local build with workspace access completed. |
| `pnpm test` and `pnpm test:api` | Nine calculation, validation, tracker and authentication checks passed. The production health HTTP test passed. |
| `pnpm test:db` | 18 pgTAP assertions passed, including real `invoice_app` membership boundaries, append-only history and direct browser-role denial. |
| `pnpm test:ui` | 11 passed. The shared artifact API test is skipped on mobile and runs on desktop. Authenticated journeys exercise the designer, template operations, cross-agency access, retry, a concurrent replay and downloads. |
| PDF inspection | Poppler parsed a one-page USD PDF and a seven-page KWD PDF. Extracted text confirms Unicode, wrapped content, literal TeX syntax, draft labels and amounts. Raster review checked the opening page, continuation table and final totals page. |
| `pnpm audit` | No known advisories returned for the npm lockfile. Debian packages were version-reviewed, without a separate image vulnerability scan. |

- [Desktop editor](artifacts/feature-006/invoice-designer-desktop.png)
- [Mobile editor](artifacts/feature-006/invoice-designer-mobile.png)
- [Mobile compiled preview](artifacts/feature-006/invoice-designer-mobile-preview.png)
- [Generated sample draft](artifacts/feature-006/sample-invoice.pdf)

## Approval verification

On December 2, 2026, ran `pnpm test:ui --config test-results/feature-006-local.config.mjs invoice-designer.browser.spec.mjs` against the running app at `http://localhost:3000`. The temporary configuration reused the desktop and mobile Chromium projects, pointed the base URL at port 3000, and omitted the managed Playwright web server. This exercised the same local database and LaTeX renderer configuration as the developer session.

Three tests passed. The shared artifact and isolation case ran on desktop and was skipped on mobile. The run verified agency setup, validation and render retry, compliance findings, saving and reopening drafts, downloads, multipage preview, concurrent generation and tenant isolation. Reviewed the desktop editor, mobile editor and mobile preview captures against the root `DESIGN.md` and the shared design system. Fresh captures and synthetic PDFs are under `test-results/feature-006-local/`.

## Limits and next slice

The designer works with agency-owned records. The existing review queue still shows sample data. Approved hours and evidence declarations are manual and retain a verification warning where applicable. Templates store company text, colors, font and layout. Logo, signature and stamp are scoped to the draft. The supported fonts cover the validated Latin and CJK examples. Drafts with unsupported glyphs or invalid layout receive a recoverable error. Hosted configuration, membership administration, source imports, verified timesheets and submission remain on the tracker. The next proposed slice is owner-managed memberships, a prerequisite for the client directory, pending owner approval.
