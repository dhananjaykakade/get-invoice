# FEATURE-012 · Shared invoice generation

**Completed for local development.** Branch `feature/012-shared-invoice-generation`. Implementation commit `bf0b71d151c24fc7131345d133895a8721dd3378`.

## Workflow and implementation

- The agency designer previews, saves, reopens and downloads drafts through its existing routes. The route handler prepares a validated invoice snapshot and selects the agency presentation. The agency repository continues to authorize members, evaluate client rules and persist versions. The finished presentation is available internally for the future freelancer and hosted API adapters.
- `src/modules/invoices/generation.ts` freezes the validated input, calculated totals, presentation and renderer revision. `latex.ts` shares the five templates across both presentations. The service returns the PDF, exact `.tex` used to compile it and a ZIP with matching normalized images and XeLaTeX instructions. `renderer.ts` runs the existing isolated Docker worker.
- Agency drafts retain `xelatex-2` and `xelatex-3`, their original hash inputs and their stored artifact bytes. Finished generation uses `xelatex-4`. This slice requires no schema migration, data rewrite, new dependency or public contract change. The application can roll back without a database rollback.

## Verification

- `pnpm test` passed 10 checks. Type checking, the production build and the production HTTP health integration test passed. `pnpm test:db` passed 61 restricted-role assertions. `pnpm audit` reported no known vulnerabilities.
- Playwright passed 19 checks with three mobile skips for cases that run once in the desktop project. Both projects used the installed Chrome through a local config override because the bundled Chromium executable was absent. The command was `pnpm test:ui --config test-results/feature-012-local.config.mjs` with Docker Desktop’s Linux context. To reproduce with bundled Chromium, use the checked-in config and the [README setup](../../README.md#verify-a-checkout).
- The real worker compiled all five finished layouts. PDF totals and invoice identifiers matched the snapshot, finished PDF and TeX carried no draft markings, and the ZIP contained the exact TeX and three referenced PNGs. The five legacy TeX checksums matched the prior implementation. Visual review covered all five finished samples rendered with Poppler.
- Playwright reopened a synthetic legacy version seeded with its pre-change content hash, saved it through the designer and verified that the original ID, version, PDF, TeX and ZIP were reused. The full suite also covered a preview failure and retry, concurrent saves, private downloads, client rules and desktop and mobile layout. The screenshots show one primary save action and the existing editable fields and preview at both widths.

[Desktop editor](artifacts/feature-012/invoice-designer-desktop.png) · [Mobile editor](artifacts/feature-012/invoice-designer-mobile.png) · [Mobile preview](artifacts/feature-012/invoice-designer-mobile-preview.png)

## Security and next slice

The agency adapter still checks sessions, membership, request origin, body size and rate limits. The worker retains its network, filesystem, resource and time bounds. The existing escaped, generated TeX path and allowlisted image names are shared by both presentations. No credentials or real invoice data are included in the fixtures or screenshots.

GEN-02 is the next proposed slice. It covers private artifact delivery and authorized access for the future freelancer and hosted API workflows. [Execution tracker](../../TODO.md)
