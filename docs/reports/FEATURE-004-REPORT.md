# FEATURE-004 · Sign-in recovery and interface refinement

**Status** Completed for local development. **Branch** `feature/004-sign-in-ui`. **Implementation commit** `fbd4fd79534414fff269fb7d20e1ef5ec7a42a0d`.

## What changed

The reported code request returned `503` because the localhost checkout lacked auth configuration and the local provider was stopped. Restored Docker Desktop, Supabase and Mailpit. Added an ignored `.env.local` for the existing server, provisioned the address from the screenshot in the local identity store, and verified the full flow with a separate synthetic account. The existing server and local mail inbox remain available.

`scripts/dev-local.mjs` and the `pnpm dev:local` command assemble local Auth configuration ahead of Next.js, reuse a running stack or start it, and provision a confirmed local test identity. The setup process keeps the elevated key outside the application. When an existing Next process owns the current project and port, Next reports the conflict. The existing localhost server was repaired in place and verified rather than replaced.

The sign-in page uses a paper-like canvas, editorial headings, a clear two-step form and a compact desktop hours reconciliation specimen. The workspace uses the same tokens and a ledger-style review queue. Its command palette, filters, status labels, review sheets and Account navigation retain their interactions. `src/app`, `src/modules/auth` and `src/modules/workspace` contain the UI and auth changes. `next.config.mjs` suppresses the development badge for an uncluttered local preview.

## Research and implementation choices

- Installed MIT-licensed Radix Themes `3.3.0` and Radix Icons `1.3.2`. Verified React 19 peer compatibility and checked that the installed TextField forwards refs to its native input and Table renders real table semantics inside its scroll wrapper. The pinned lockfile captures the component dependencies. Theme styles load once at the root. The existing dialogs retain keyboard and focus handling. [Radix documentation](https://www.radix-ui.com/themes/docs/overview/getting-started).
- Applied flat surface and typography guidance from getdesign.md and interaction-detail guidance from Interfaces. Used React Bits Stepper as the reference for the email and code progression, leaving step state tied to the verified server flow. Reviewed the Stepper source, its animation and icon dependencies, and its MIT plus Commons Clause license. Adopted the interaction pattern without vendoring source or configuring a connector. [getdesign.md](https://getdesign.md/airtable/design-md) · [Interfaces](https://interfaces.dev/) · [React Bits Stepper](https://reactbits.dev/components/stepper).

## Contracts and security

The route error status, request-ID format, origin enforcement, code expiry, rate limiting and cookie behavior keep their existing contracts. The server logs a coarse reason for 503 responses, without addresses, request bodies or keys. Local test mail stays in Mailpit. No schema, financial writes, new tenant access, uploads or hosted configuration changes. The queue remains read-only and uses labeled fixtures.

## Verification

| Check | Result |
| --- | --- |
| Existing dev server on `http://localhost:3000` | Sign-in returned 200, the code request returned 202, Mailpit received the message, verification returned 200 and the authenticated workspace returned 200. |
| `pnpm dev:local` | Verified existing-stack discovery and idempotent provisioning. The original dev process already owned port 3000, so the launcher stopped and the repaired original process served the live flow. |
| `pnpm install --frozen-lockfile`, `pnpm typecheck`, `pnpm build` | Passed. |
| `pnpm test`, `pnpm test:api`, `pnpm test:db` | Six unit, one production HTTP and six database checks passed. |
| `pnpm test:ui` | All eight Playwright tests passed in desktop and mobile Chromium. Includes Mailpit code delivery, recovery messaging for 503, preserved input, keyboard focus, search, filtering, detail sheet, and sign-out. |
| `pnpm audit` | Zero known advisories reported. |

Reviewed desktop and mobile screenshots after removing a duplicate focus ring from Radix text fields. [Desktop sign-in](artifacts/feature-004/desktop-sign-in.png) · [Desktop queue](artifacts/feature-004/desktop-review-queue.png) · [Mobile sign-in](artifacts/feature-004/mobile-sign-in.png) · [Mobile code entry](artifacts/feature-004/mobile-code-entry.png) · [Mobile queue](artifacts/feature-004/mobile-review-queue.png) · [Mobile details](artifacts/feature-004/mobile-review-details.png).

The sign-in repair is local. Hosted mail delivery and agency management remain later work. The next planned backend slice is agency management and tenant isolation under AGENCY-03 and DB-02.
