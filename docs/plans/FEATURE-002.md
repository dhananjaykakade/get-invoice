# FEATURE-002 · Authentication

## User story and scope

A provisioned agency staff member can use their work email to sign in, reach a protected workspace entry screen and sign out. The owner approved this slice after reviewing the initialization report. The starting branch is `feature/001-project-initialization` at `bde02e5`. The only application contract at intake is `GET /api/health`. There are no existing user records, routes with UI, migrations or integrations in the checkout. Use `feature/002-authentication`.

## Experience

- `/sign-in` opens with one action, **Email me a code**. The user can enter the code, resend it after a cooldown or change the email. A single labeled code input supports mobile keyboards, paste and autofill. Verify and resend failures keep the email in place. Pending actions prevent duplicate submissions. Inline messages and focus changes explain the next step.
- Keep the form as the visual priority. Use a restrained product panel on wide screens with one clearly labeled example of billed versus approved hours. On small screens, make the form available immediately. Reuse the type, color, spacing, field and button styles on the protected page. Support keyboard, narrow screens, safe-area insets and reduced motion. Present a skeleton only for waiting that would leave the view empty.
- `/workspace` shows the verified email and a sign-out action. A signed-out visitor returns to sign-in. The single destination needs no command palette or breadcrumbs yet. Agency creation and tenant permissions belong to FEATURE-003.

## Application and data boundaries

- Use Next.js server components for route entry and identity checks, client components for form interactions, route handlers for JSON writes and a server-only Supabase adapter. Keep the liveness API independent of Auth configuration.
- Supabase Auth owns the canonical identity, unique sign-in email, passwords if present, codes and sessions in provider-managed PostgreSQL. Version local stack configuration and the OTP template. Rehearse a clean reset and exercise identity uniqueness and restricted database access against the provider schema. There is no application identity table to duplicate `auth.users`. Agency tables, private files and financial storage are outside the slice.
- Keep account provisioning restricted to operators. Use the local admin API to create synthetic test users, with elevated credentials confined to local test setup. Deliver local code emails to Mailpit. Review mail expiry and request cooldown in the versioned local config.

## HTTP and security

| Endpoint | Contract |
| --- | --- |
| `POST /api/auth/code` | Accept a bounded JSON email. Return `202` with the same response for provisioned and unknown addresses and per-address email cooldown. |
| `POST /api/auth/verify` | Accept email and the six-digit code as a string. Return `200` and set server-managed session cookies after successful verification. Reject invalid, expired and replayed codes without exposing provider details. |
| `POST /api/auth/sign-out` | Revoke the current session and clear its cookies. Repeat requests after successful sign-out are safe. If revocation fails unexpectedly, show the error and allow retry. |

Validate content type, body size, exact fields and configured origin before calling Auth. Return stable public codes with request IDs. Use private, non-cacheable responses. Preserve the leading digits of codes, reject cross-origin writes, and keep codes, cookies, email addresses and provider payloads out of application logs. Use HTTP-only, same-site cookies, secure over HTTPS. Verify the user on the server before serving the workspace. Refresh sessions with the supported server SDK. Keep provider limits enabled and record their implications for locally proxied requests. Financial retry keys and undo are outside the authentication workflow.

## Dependencies and verification

Use the official Supabase JavaScript and SSR packages for managed Auth and cookie lifecycle. Use a pinned Supabase CLI for reproducible local setup and Playwright for browser coverage. Review the lockfile, run the advisory audit and update Next within the current major for the existing release blocker if the patched installation verifies. Use no client-side UI library or remote visual assets.

- Unit and API coverage includes malformed input, oversized bodies, wrong origin, absent configuration, provider failure, retry, repeated sign-out and regression of `/api/health`.
- Local identity coverage includes provisioning uniqueness, restrictions on direct reads and writes to provider identity tables, and issuing, verifying and invalidating codes and sessions. Agency-to-agency tests apply when agency entities exist.
- Playwright exercises signed-out redirects, keyboard and mobile layouts, invalid and unavailable states, pending submission, sign-in, sign-out and protected navigation. Capture desktop and mobile screenshots with synthetic fixtures, and review the screenshots alongside the interactions.
- Completion requires a production build, strict TypeScript, the dependency review, verified browser and local identity checks and an updated tracker, architecture, decisions and implementation report. Report any blocked checks with the reason and keep affected tasks open.

Reference the [Supabase passwordless sign-in documentation](https://supabase.com/docs/guides/auth/auth-email-passwordless), [local CLI configuration](https://supabase.com/docs/guides/local-development/cli/config) and [Playwright device emulation](https://playwright.dev/docs/emulation).
