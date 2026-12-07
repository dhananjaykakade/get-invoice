# FEATURE-015 · Get Invoice landing page

**Completed for local development.** Branch `feature/015-get-invoice-landing`. Implementation commit `dde1ecfa8bc75d2475181e7ad11c73b2dfba7276`.

## Workflow and implementation

- `/` now introduces the freelancer editor. **Create an invoice** opens the existing authenticated editor route. Signed-out visitors continue with Google. **Agency sign-in** opens the existing email-code entry.
- The supplied hero informed the typography, lead action and staged product demonstration. The sample shows details, layout and preview using Radix tabs, synthetic invoice data, shared minor-unit calculations and the product’s existing design tokens. A short panel transition respects reduced motion.
- The home route renders statically. The change uses no remote imagery, new package, credential, API, database migration or invoice write. Authentication remains in the existing destination routes. There are no new storage, authorization, upload, logging or rate-limit paths. The public copy covers editor features available locally. Freelancer downloads and the hosted API remain tracked separately.

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test:api` and all 10 unit checks passed. `pnpm audit` reported no known vulnerabilities.
- Desktop and mobile Playwright checks passed against the running local app with an ignored local Chrome configuration (`pnpm test:ui --config test-results/feature-015-local.config.mjs`). They verified the preview total, example link, keyboard and touch tab controls, reduced motion, and both sign-in destinations. Under the shared Playwright config, select `landing.browser.spec.mjs` to run those tests.
- A separate Chrome check found no horizontal overflow at 320, 768, 901 and 1440 CSS pixels and confirmed the CTA reached the configured Google button. It stopped before Google authentication. The database-backed browser suites were outside this landing-page check, and the local Docker engine was unavailable. Screenshot review confirmed the active tab contrast and readable amount alignment in both layouts.

[Desktop landing page](artifacts/feature-015/landing-desktop.png) · [Mobile landing page](artifacts/feature-015/landing-mobile.png)

## Next slice

`WEB-07` connects verified Clerk identities to private document ownership and adds generation and downloads for the first freelancer invoice. [Execution tracker](../../TODO.md)
