# FEATURE-002 · Authentication

**Status** Completed for local development. **Branch** `feature/002-authentication`. **Implementation commit** Recorded in the follow-up documentation commit.

## Delivered workflow

A provisioned staff member opens `/sign-in`, requests a six-digit code by work email and enters the code to reach `/workspace`. The workspace displays the verified address and offers sign-out. The form handles malformed addresses, wrong and expired codes, delivery or network errors, and retry. A resend countdown gives feedback while the provider cooldown applies. Signed-out visitors to `/workspace` return to sign-in. The desktop introduction includes a labeled example comparing approved and billed hours. On mobile the form takes priority.

## Files and contracts

- `src/app` adds the root layout, sign-in page, protected workspace, skeleton and error views, shared styles and authentication route adapter. `src/modules/auth` holds the form, sign-out control, input validation, browser request helper and server-only Supabase adapter. `src/proxy.ts` refreshes workspace session cookies.
- `supabase/config.toml` pins local PostgreSQL 17 and provider settings. `supabase/templates/sign-in.html` sends the OTP via Mailpit. `supabase/tests/identity.test.sql` tests canonical Auth identity constraints and direct table access using the `anon` and `authenticated` roles. The pinned CLI installs the Supabase-owned schema. There are no application-owned tables or schema migrations in this slice.
- `POST /api/auth/code`, `/api/auth/verify` and `/api/auth/sign-out` add bounded JSON write endpoints with stable error codes, request IDs and no-store responses. The existing liveness contract is covered by regression tests. The HTTP contracts and session boundary are documented in [Architecture](../ARCHITECTURE.md#implemented-authentication).
- `.env.example` lists the application origin, Supabase URL and publishable key. `scripts/` adds local stack discovery and synthetic account provisioning. `package.json` and `pnpm-lock.yaml` pin the runtime and test changes. `playwright.config.mjs`, the auth test files and the extended liveness integration cover the application through its public entry points.
- `AGENTS.md`, `README.md`, `TODO.md`, `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` record the current workflow, route contracts, local setup and ADR-006 through ADR-007. [FEATURE-002 plan](../plans/FEATURE-002.md).

## Dependencies and security review

- The Supabase JavaScript SDK `2.120.0` and SSR adapter `0.12.7` provide email verification and server cookie handling. Playwright `1.65.2` exercises real browser journeys. CLI `2.108.0` pins the local Supabase setup and database tests. The frozen lockfile installs successfully with pnpm `10.15.1`.
- Next.js was upgraded from `16.3.6` to `16.4.6`, which is outside the affected range in the initialization advisory. The online audit also flagged `source-map-js 1.2.1` via PostCSS. A scoped override installs `1.2.2`, and the follow-up audit reported zero known vulnerabilities. [Next.js advisory](https://github.com/vercel/next.js/security/advisories/GHSA-7qx7-33qx-rqx2). [Source-map-js advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q).
- Auth writes enforce the exact configured origin and cap request sizes. Account-specific code-request rejection and cooldown responses share the same public status and body as accepted requests. The provider enforces signup policy and code expiry, reuse and throttle limits. The local CLI email setting must enable the provider independently of the global signup flag. Playwright checks both policies against the running stack.
- The workspace verifies identity against Supabase. Sessions use HTTP-only, same-site cookies with the secure host prefix on HTTPS. The API returns generic unexpected errors and application logs emit request IDs without request bodies. The Supabase SDK emits a refresh-not-found diagnostic for revoked synthetic sessions. Review of that output found no token or email values. No production credentials, document inputs, direct application SQL, file uploads or financial writes are present.

## Verification record

| Command | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed on Windows with hoisted linking. |
| `pnpm typecheck` | Passed generated route types and strict TypeScript. |
| `pnpm test` | Six tests passed for tracker integrity and exact email/code validation. Node 22.12 emitted its expected type-stripping warning. |
| `pnpm build` | Production webpack build passed. |
| `pnpm test:api` | One production HTTP integration passed, covering the liveness shape, cache controls, rejected writes, disabled image optimizer and redacted unconfigured-auth response. |
| `pnpm run supabase db reset --local --no-seed` and `pnpm test:db` | Local reset passed. Six pgTAP checks passed for identity constraints and denied direct identity reads and writes under real restricted roles. |
| `pnpm dev:account billing@example.com` | Provisioned a confirmed local-only example account. |
| `pnpm test:ui` | Six Chromium cases passed across a 1440 × 960 desktop and a 390 × 664 mobile viewport with reduced motion. Verified keyboard focus, touch, pending duplicate prevention, input preservation, resend and retry, real mail delivery, code expiration and reuse, identity uniqueness, signup denial, invalid or stale sessions, sign-out, CSRF and request limits. |
| `pnpm audit` | Online advisory check passed after the patch. |

The first browser runs identified two provider integration issues. The local email flag disabled the provider, and unknown addresses returned `otp_disabled`. The corrected configuration and neutral response mapping passed the full rerun. The final screenshot review checked the form hierarchy, button prominence, focus, error legibility and the labeled financial example at desktop and mobile sizes.

- [Desktop sign-in](artifacts/feature-002/desktop-sign-in.png)
- [Desktop invalid code](artifacts/feature-002/desktop-invalid-code.png)
- [Mobile sign-in](artifacts/feature-002/mobile-sign-in.png)
- [Mobile code entry](artifacts/feature-002/mobile-code-entry.png)
- [Mobile protected workspace](artifacts/feature-002/mobile-workspace.png)

## Limitations and next feature

The local stack uses Mailpit and a synthetic account. Hosted SMTP, HTTPS and deployment-specific rate limits remain release checks. The provider revokes refresh tokens at sign-out and separately governs the lifetime of an already issued access token. [Supabase sign-out behavior](https://supabase.com/docs/reference/javascript/auth-signout).

FEATURE-003 introduces agency creation, membership, roles and tenant-scoped policies. Two-agency RLS tests and a rollback plan apply when those tables are added. This branch is local.
