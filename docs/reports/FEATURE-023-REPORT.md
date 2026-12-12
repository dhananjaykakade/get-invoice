# FEATURE-023 · Hold agency sign-in for the freelancer launch

**Completed for local development.** Branch `feature/023-agency-sign-in-hold`. Implementation commit `838278bfadf85e381020a006389e572deb0d77b5`.

## Workflow and contract

- The landing and freelancer sign-in pages link to **Agency workspace**. By default, `/sign-in` displays **Agency workspace is coming soon** and a primary action to continue to freelancer Google sign-in. The status screen reuses the existing sign-in styles, typography, focus and Radix button.
- The [server setting](../../src/modules/auth/agency-access.ts) controls both the form and code operations. When closed, `POST /api/auth/code` and `POST /api/auth/verify` return `403 AGENCY_SIGN_IN_CLOSED` with a request ID and a private, no-store response before any provider request. Stale forms display the closure message. The existing signed-in agency routes keep their session and membership checks. Sign-out remains available.
- Set `AGENCY_SIGN_IN_ENABLED=true` in a private environment and restart to restore the existing origin checks, provider throttling, local Mailpit flow and session cookies. The change uses existing dependencies and requires no migration. [ADR-038](../DECISIONS.md)

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (12 checks), `pnpm test:api` (1 integration check), `pnpm test:db` (108 assertions) and `pnpm audit` (0 known advisories) passed. The HTTP integration verified both closed code operations and the direct sign-in page.
- With `AGENCY_SIGN_IN_ENABLED=false`, six local Playwright cases passed for the public route, desktop keyboard and mobile touch navigation, signed-out freelancer access, Google OAuth redirect, and availability of agency sign-out. Select tests with `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'the public landing page explains|signed-out freelancer navigation|Google sign-in starts'`.
- With `AGENCY_SIGN_IN_ENABLED=true`, four local Playwright cases passed for the existing agency email-code flow on desktop and mobile, including sign-out and revoked-session denial. Select tests with `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'the public landing page explains|keyboard and touch users can sign in'`. The ignored local config selects Chrome and Clerk development credentials. Google verification reached the OAuth handoff.
- [Desktop coming-soon screen](artifacts/feature-023/agency-coming-soon-desktop.png) · [Mobile coming-soon screen](artifacts/feature-023/agency-coming-soon-mobile.png)

Verify the default-closed setting in staging under the freelancer release checks in `DEP-02`. [Execution tracker](../../TODO.md)
