# FEATURE-007 · Invoice layouts

Status **Completed for local development**. Branch `feature/007-invoice-layouts`. Implementation commit `05327e32d24ba9e40396dfef5a6d62dfed2ab5d0`.

## Workflow

Choose **Invoice layout** in **Invoice details**. Statement shows the outstanding balance and due date above the line items. Compact uses tighter spacing to fit more line items per page. Classic centers the invoice title and pairs the sender and recipient addresses. The existing preview, typography and branding fields apply to all five layouts. Agency owners can keep a layout with their company details in **Saved templates**.

The editor uses the project’s labeled select and helper text. New layouts share the existing financial and payment sections, checked input, and isolated renderer. The API accepts three additional layout identifiers in its existing settings object. No migration or dependency changes were needed. Ledger and Letterhead retain their rendering revision and rendered source for repeat saves. Tenant policies, upload limits, rate limits and TeX escaping remain in effect.

## Verification

| Check | Result |
| --- | --- |
| `pnpm test`, `pnpm typecheck` and `pnpm build` | 10 checks passed, including the layout allowlist for drafts and templates. Strict types and the production build passed. |
| `pnpm test:api`, `pnpm test:db` and `pnpm audit` | The production health API and 18 restricted-role database assertions passed. The npm audit reported no known vulnerabilities. |
| Playwright against `http://localhost:3000` | Ran `pnpm test:ui --config test-results/feature-007-local.config.mjs invoice-designer.browser.spec.mjs` using the project’s desktop and mobile Chromium configurations with the live local app. Three passed. The shared API checks ran on desktop only. The suite verifies previews and PDF exports for each layout, agency-template reuse, an unchanged older PDF, and a repeat save of that older revision. |
| PDF inspection | Poppler validated and rasterized an export of each new layout. The same 38-line KWD invoice used six pages in Compact and seven in Letterhead. SHA-256 checks matched the Ledger and Letterhead LaTeX fixture outputs recorded before implementation. |

- [Statement preview](artifacts/feature-007/statement-preview.png)
- [Compact preview](artifacts/feature-007/compact-preview.png)
- [Classic preview](artifacts/feature-007/classic-preview.png)
- [Desktop layout picker](artifacts/feature-007/layout-picker-desktop.png)
- [Mobile layout picker](artifacts/feature-007/layout-picker-mobile.png)

## Next slice

Owner-managed memberships remains the next proposed workflow, pending approval.
