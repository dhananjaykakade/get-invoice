# FEATURE-014 · Freelancer registration with Google

**Completed for local development.** Branch `feature/014-freelancer-google-sign-in`. Implementation commit `2a0ee32c1221486d4f15910f815b4c34db80273d`.

## Workflow and implementation

- The home page leads to the freelancer flow. `/freelancer/sign-in` presents Google through Clerk’s prebuilt sign-in-or-up component. Both returning and new users are directed to `/freelancer/create`. The editor requires a verified Clerk session. Existing agency users keep their Supabase email-code entry at `/sign-in`, agency memberships and stored downloads.
- The freelancer editor reuses the invoice field groups, Radix controls and shared calculation and rendering engine. It opens without agency or company setup, displays totals, preserves fields when validation or rendering fails and can show the last rendered page after further edits. The mobile layout uses a single column with a link to the preview.
- `POST /api/freelancer/preview` checks the verified Clerk session and exact application origin, validates the existing invoice schema and returns the page PNGs for the finished presentation. It caps JSON bodies at 1,080,000 bytes and allows 12 render requests per user per minute in each process. Responses are private and include request IDs. This slice stores accounts in Clerk and keeps preview input in the editor. It adds no database migration and does not write invoice versions. Finished freelancer downloads are tracked in `WEB-07`.
- The dependency lockfile pins MIT-licensed `@clerk/nextjs` at `7.10.13` and the Playwright helper `@clerk/testing` at `2.3.12`. An audit identified a transitive Ed25519 advisory. The lockfile now uses `@stablelib/ed25519` `2.1.1` under `standardwebhooks`. The final audit reported no known vulnerabilities. [Advisory](https://github.com/advisories/GHSA-x3ff-w252-2g7j)

## Verification

- `pnpm test` passed 10 checks. Type checking, production build and `pnpm test:api` passed. The HTTP check covers the signed-out editor and the unavailable preview response when Clerk keys are absent. `pnpm test:db` passed all 72 assertions.
- `pnpm test:ui --config test-results/feature-014-local.config.mjs` passed 27 checks with three mobile skips for server cases executed on desktop. The final freelancer-only run passed six checks after improving the primary button contrast. Both runs used locally installed Chrome at desktop and mobile sizes and an isolated Clerk development app with Google enabled.
- Playwright verified the browser handoff to Google OAuth and stopped before consent. The authenticated editor checks used real Clerk development sessions for disposable synthetic accounts. They verified the fixed redirect even when an agency destination was supplied, separation from agency access, same-origin preview authorization, required field feedback, rendering recovery, sign-out and renewed denial after sign-out. The run did not exercise Google account consent or registration with a live Google identity.
- The screenshots use synthetic invoice details. Visual review checked the Google action, editor layout, responsive preview navigation, readable totals and desktop and mobile overflow. Clerk’s temporary keys and Playwright’s local config stay outside source control. Configure a development Clerk app for ongoing local use. [Local setup](../../README.md#freelancer-google-sign-in)

[Desktop Google sign-in](artifacts/feature-014/google-sign-in-desktop.png) · [Mobile Google sign-in](artifacts/feature-014/google-sign-in-mobile.png)

[Desktop editor](artifacts/feature-014/freelancer-editor-desktop.png) · [Mobile editor](artifacts/feature-014/freelancer-editor-mobile.png) · [Mobile preview](artifacts/feature-014/freelancer-mobile-preview.png)

## Next slice

`WEB-07` connects verified Clerk identities to private document ownership, publishes finished invoices and lets freelancers download PDF and editable TeX. [Execution tracker](../../TODO.md)
