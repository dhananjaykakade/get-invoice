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

## Animated hero revision

Implementation commit `9bb9543ce41abb6b5c17db4bbc5821109563c119`. The centered hero and layered foreground follow the supplied [21st.dev reference](https://docs.21st.dev/%40floodesign/components/cold-email-crowd-hero). Original invoice sheets take the place of the crowd. The motion shows a sample total being calculated and a preview becoming ready. It uses local markup and CSS with a keyboard-operable pause control and a still reduced-motion layout. The interactive sample remains below the hero. Routes outside `/` and their contracts are unaffected.

All four landing Playwright checks passed across desktop and mobile, including animation playback, pause, resume, reduced motion, the example tabs and sign-in navigation. Type checking, production build, HTTP integration and 10 unit checks passed. The database-backed suites were outside this landing-only revision.

[Desktop landing page](artifacts/feature-015/landing-desktop.png) · [Mobile landing page](artifacts/feature-015/landing-mobile.png)

## Next slice

`WEB-07` connects verified Clerk identities to private document ownership and adds generation and downloads for the first freelancer invoice. [Execution tracker](../../TODO.md)
