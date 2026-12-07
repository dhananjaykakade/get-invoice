# FEATURE-017 · Freelancer field examples

**Completed for local development.** Branch `feature/017-freelancer-field-examples`. Implementation commit `a5e5de2f88237bad20804477e725798b547c1741`.

## Workflow

- The freelancer worksheet shows fictional examples for invoice identifiers, billing periods, contact and address details, line descriptions and optional payment fields. Accessible descriptions explain due dates, purchase orders, units, deposits and other terms where the label alone may be unclear.
- Shared invoice field definitions supply the display copy. The freelancer editor passes examples to Astryx as placeholders and associates descriptions with both Astryx inputs and native dates. Required values remain blank until the freelancer enters them. Agency controls continue to use their existing rendering path.
- No dependencies, API contracts, storage, database schema, permissions or upload handling changed. The preview uses the same validated invoice snapshot and renderer. Example strings are never assigned to invoice state.

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (10 checks) and `pnpm test:api` (1 check) passed. Type checking was retried after temporarily stopping Docker to free host resources.
- The signed-in freelancer Playwright case passed on desktop and mobile Chrome using disposable Clerk accounts and the local renderer. It verified blank values alongside placeholders, accessible descriptions, empty-form validation, unchanged optional values in the preview request, recovery after a failed preview, and successful rendering.
- Reproduce the freelancer check with `pnpm test:ui --grep 'new verified freelancer'` and local Clerk development, Supabase and renderer configuration. The run used the ignored `test-results/feature-014-local.config.mjs` to select Chrome and provide the development credentials.
- The desktop agency regression reached compliance review and rendered the draft preview. The local PostgreSQL connection then dropped during the save flow. Both desktop and mobile retries remained blocked by the local Supabase connection, including after restarting its authentication and gateway containers. Full agency download verification remains pending.
- [Desktop worksheet](artifacts/feature-017/freelancer-empty-desktop.png) · [Mobile invoice details](artifacts/feature-017/freelancer-details-mobile.png)

The next proposed product slice remains `WEB-07`, the first freelancer PDF and TeX downloads. [Execution tracker](../../TODO.md)

## Focus and local startup follow-up

Implementation commit `1e65ace9b7176a30b9afad2d6082c96752c1776a`. The freelancer text controls now show one focus outline at the field boundary for keyboard and touch input. `pnpm dev` uses an explicit port 3000, matching the app’s local origin and `pnpm dev:local`.

The previous project server owned port 3000. With that server running, the updated command reported the conflict directly on port 3000. After stopping it, a fresh `pnpm dev` started on port 3000 and returned HTTP 200 from `/api/health`. The verification server was stopped to leave the port available.

The production build and 10 unit checks passed. The first dev-server Playwright run stopped during Clerk initialization. Both signed-in Playwright cases passed against the production build, confirming keyboard focus on desktop, touch focus on mobile, and successful invoice preview. [Desktop focus](artifacts/feature-017/freelancer-focus-desktop.png) · [Mobile focus](artifacts/feature-017/freelancer-focus-mobile.png)
