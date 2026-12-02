# FEATURE-004 · Sign-in recovery and interface refinement

Start from `2e1d6d6` on `feature/004-sign-in-ui`. The user reported a 503 on the email code request and asked for a library-backed redesign. Intake found a clean checkout, an example environment file, no local environment overrides and no listener on the Supabase port. The auth API returns 503 if configuration is missing or the provider cannot serve the request.

## Workflow and design

A reviewer opens the localhost URL, requests a code, reads it in the local inbox and opens the review queue. The sign-in form is the primary task. An editorial, paper-like layout replaces the full-height marketing split. On desktop, a compact specimen shows the review workflow. On mobile, show the form first. Show the current email or verification step using a restrained progression. In the workspace, use the same paper and ink colors, a compact navigation rail, and a ledger-style review table with one primary action. Preserve command search and review details.

Use the flat surfaces and density guidance from [getdesign.md's Airtable analysis](https://getdesign.md/airtable/design-md) and the attention to spacing, readable controls and keyboard hints shown by [Interfaces](https://interfaces.dev/). Review the [React Bits Stepper](https://reactbits.dev/components/stepper) and its source and license. Borrow the two-state orientation pattern with existing auth state. Keep the form, focus and server-confirmed progress independent of animation. Use installed Radix Themes controls and table with Radix Icons for accessible, consistent UI. Review versions, compatibility, runtime impact and licensing before adoption. [Radix setup](https://www.radix-ui.com/themes/docs/overview/getting-started).

## Local setup, API and security

Add an explicit `pnpm dev:local` path that starts or reuses the project Supabase stack, provisions a confirmed local example identity and launches Next with the discovered publishable key and configured loopback origin. Accept an explicitly supplied local test email and handle repeat provisioning safely. Retain `pnpm dev` for custom configuration. Use Mailpit for captured mail. Restore the live checkout without replacing user environment files or stored accounts. Make API diagnostics distinguish absent configuration from provider failures in logs without recording secrets or email, and show actionable local setup and recovery messages on localhost. Keep the public error contract, OTP, cookie, origin, size and account-enumeration protections.

No migrations, invoice writes, tenant permissions or production deployment. Next.js remains the server. The local workflow never uses managed credentials or sends live mail. No financial operation is added.

## Verification and acceptance

Run the launcher against the local stack and exercise real code delivery in Mailpit through localhost. Validate configured and unconfigured behavior, actual account flow, invalid input, mobile and keyboard behavior, command search, review details, build, liveness, database regressions and dependency advisories. Review Playwright screenshots of both routes. Record the local URL, limitations and implementation hash, and retain the local server for the requested access.
