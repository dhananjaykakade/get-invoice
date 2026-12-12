# FEATURE-024 · Freelancer web launch checks

**Local verification passed. DEP-02 is in progress.** Branch `feature/024-freelancer-web-launch-checks`. Implementation commit `021b7c6daabe5f865dd1b9beffbf8cf92694fbfe`.

## Changes and verification

- The [launch plan](../plans/FEATURE-024.md) records the public and private test modes and the staging acceptance checklist. The [landing test](../../tests/landing.browser.spec.mjs) exercises closed agency code requests and verification with same-origin JSON and checks that the response sets no cookie. The [freelancer test](../../tests/freelancer.browser.spec.mjs) checks rejected oversized and mismatched logo files, the HTTP body limit and history recovery by keyboard and touch. Those checks use existing routes and dependencies. No schema migration is required.
- Visual review found low contrast in the history recovery screen. The [freelancer stylesheet](../../src/modules/freelancer/freelancer.css) now applies the existing teal and red text tokens. Screenshot colors measured 8.77:1 for the active Retry label and 9.95:1 for the message.
- A clean archive of the approved FEATURE-023 tip passed `pnpm install --frozen-lockfile` with Windows hoisted linking, `pnpm typecheck`, `pnpm test` (12 checks), `pnpm build`, `pnpm test:api` (1 check) and `pnpm audit` (0 known advisories). The final branch passed typecheck, build, API and unit checks again. Local `pnpm test:db` passed all 108 restricted-role and database assertions.
- Public mode passed 12 Playwright cases on desktop and mobile. They exercised the Google OAuth handoff and a signed-in flow with disposable Clerk development sessions, saved contacts, tax, preview and publishing failures, PDF and editable LaTeX, exact re-downloads, cross-account denial, payment tracking, and duplicate-safe reminders delivered to Mailpit. Google consent with a live account remains a staging check.
- Private mode passed 21 Playwright cases with three desktop-only server cases skipped on mobile. Coverage included email-code login, memberships, billing rules, client isolation, legacy drafts and downloads. Both freelancer editor cases passed again after the contrast change, including a real local database timeout, the loading state and successful retry. The deliberate failure produced a generic history error and a redacted request ID in the log.

The Windows browser runs used local Chrome, Supabase, Mailpit, Clerk development credentials and the Docker renderer. From an already built checkout with the ignored local config, select the runs with the following PowerShell commands.

```powershell
$env:DOCKER_CONTEXT = 'desktop-linux'
$env:AGENCY_SIGN_IN_ENABLED = 'false'
pnpm test:ui --config test-results/feature-014-local.config.mjs freelancer.browser.spec.mjs landing.browser.spec.mjs
$env:AGENCY_SIGN_IN_ENABLED = 'true'
pnpm test:ui --config test-results/feature-014-local.config.mjs auth.browser.spec.mjs invoice-designer.browser.spec.mjs
$env:AGENCY_SIGN_IN_ENABLED = 'false'
pnpm test:ui --config test-results/feature-014-local.config.mjs freelancer.browser.spec.mjs --grep 'new verified freelancer'
```

See [local verification setup](../../README.md#verify-a-checkout) for the checked-in Playwright config and Clerk environment variables.

[Desktop editor](artifacts/feature-024/freelancer-editor-desktop.png) · [Mobile preview](artifacts/feature-024/freelancer-mobile-preview.png) · [Mobile reminder](artifacts/feature-024/freelancer-reminder-mobile.png) · [Desktop recovery](artifacts/feature-024/invoice-history-error-desktop.png) · [Mobile recovery](artifacts/feature-024/invoice-history-error-mobile.png)

## Remaining for DEP-02

The repository has no configured staging origin and GitHub returned zero public deployment records and zero Actions workflows. Staging needs a confirmed HTTPS target and access to its hosting, test identity, mail and database recovery settings. Run the staging checklist there to verify live Google consent, the SMTP relay, alert routing, backup restore and application rollback. Link hosted CI evidence under `INF-02` and close the release security review under `SEC-04` before closing `DEP-02`. [Execution tracker](../../TODO.md)
