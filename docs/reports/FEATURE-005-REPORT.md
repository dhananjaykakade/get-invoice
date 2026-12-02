# FEATURE-005 · Invoice review triage

**Status** Completed for local development. **Branch** `feature/005-invoice-review-ui`. **Implementation commit** `a76b9a0eba7b4a0ac92b1fdddda235f7fd111967`.

## Delivered workflow

The authenticated invoice review page places **Review first blocker** beside the count of blocked sample invoices. Rows show why an invoice is blocked, has warnings or is ready. Search, filter counts and the live result count sit together above the table. Mobile rows retain the invoice ID, amount, readiness label and reason. The open review places expected and actual values before the explanation and keeps Close visible while scrolling. An unavailable sample link shows a dismissible message and leaves the queue usable.

`invoice-queue.tsx` derives status summaries from the existing sample findings and orders the displayed checks by impact. `workspace.css` applies the installed guide’s approach to alignment, subtle rules, compact controls and whitespace. The app uses its existing Radix controls, tokens and native dialog. `tests/auth.browser.spec.mjs` exercises authenticated interactions and captures the production-rendered views. [Root guide](../../DESIGN.md) · [Feature plan](../plans/FEATURE-005.md).

## Contracts and review

The sample fixtures, amounts, auth boundary, database schema, API and dependency lockfile are unchanged. The only input added to the workflow is recovery from an unknown invoice selection, which is resolved against the existing fixture and rendered with fixed text. The slice adds no network requests, uploads, mutations, credentials or logging. The audit reported zero known vulnerabilities. Existing authentication, liveness and role-policy regressions still pass.

## Verification

| Command | Result |
| --- | --- |
| `pnpm typecheck` and `pnpm build` | Passed strict TypeScript and the production build. |
| `pnpm test`, `pnpm test:api`, `pnpm test:db` | Six unit and tracker checks, one HTTP integration and six PostgreSQL identity checks passed. |
| `pnpm test:ui` | Eight Chromium cases passed at 1440 × 960 desktop and 390 × 664 mobile with reduced motion, including real authentication, triage, comparison, sticky Close, keyboard focus return, filters, empty results, unavailable links and a 320px overflow check. |
| `pnpm audit` | Passed with zero known vulnerabilities. |

The first mobile screenshot placed the first invoice just below the initial viewport. Reduced the toolbar height and moved the primary action alongside the blocker count at 390px. The final test asserts the first client name is visible without scrolling. The workspace’s existing auth-loading and service-error views were outside the visual edit. The browser suite exercised the new invalid-link and empty-filter states.

- [Desktop queue](artifacts/feature-005/desktop-review-queue.png) · [Desktop review details](artifacts/feature-005/desktop-review-details.png)
- [Mobile queue](artifacts/feature-005/mobile-review-queue.png) · [Mobile review details](artifacts/feature-005/mobile-review-details.png)

The review remains read-only and uses labeled examples. Agency management and tenant isolation remain the next backend slice under AGENCY-03 and DB-02.
