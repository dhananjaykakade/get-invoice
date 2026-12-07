# FEATURE-020 · Freelancer invoice history

**Completed for local development.** Branch `feature/020-freelancer-invoice-history`. Implementation commit `e4df53ca5851f67cf5e86e2fedbf8d2bac12c36c`.

## Workflow

- The freelancer workspace links **Create invoice** and **Invoice history**. Preparing downloads saves the invoice, and the history shows all published invoices for the current freelancer, newest saved first.
- Search matches invoice numbers and client names. The ledger shows invoice and saved dates, the stored total and the currency. Multiple documents sharing an invoice number remain separate rows. The PDF link is visible and **More formats** offers editable LaTeX and the source ZIP. The mobile ledger keeps the same information and actions without horizontal scroll.
- History reads stored details and artifacts. The workflow is read-only and covers published invoices. Earlier snapshots do not change when a billing contact is updated.

## Contracts and security

The dynamic history route verifies the Clerk session. Its query uses the existing owner-scoped transaction and row-level policy. The server projects the invoice ID, number, client, dates, currency and stored total. The existing 100-document account quota bounds the search set. Attachments use the established non-cacheable download endpoint with an owner check on every request. Unavailable history shows a retry state and logs a redacted event. No new dependencies, schema, migrations or JSON endpoints were required.

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (11 checks), `pnpm test:api` (1 check), `pnpm test:db` (89 assertions) and `pnpm audit` passed.
- Playwright used disposable Clerk development accounts, the local Supabase stack and the Docker renderer. It exercised empty and populated history, searching, clearing and restoring focus, newest-first ordering with duplicate numbers, keyboard and touch controls, and signed-out and cross-account protection. It compared all three re-downloads byte for byte with the original files.
- The desktop case held a short-lived lock on the local document table to verify the loading state, error and recovery. The existing desktop and mobile agency draft and download checks passed. The first browser run had an overly broad alert locator that also matched Next.js route announcements. The targeted rerun scoped the assertion to the history screen.
- Local command `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'freelancer navigation|new verified freelancer|the editor renders, validates and downloads an agency draft'`. The ignored config selects Chrome and supplies development Clerk credentials. All four freelancer cases passed on the final history rerun.
- [Desktop history](artifacts/feature-020/invoice-history-desktop.png) · [Mobile history](artifacts/feature-020/invoice-history-mobile.png) · [Empty history](artifacts/feature-020/invoice-history-empty-desktop.png) · [Loading](artifacts/feature-020/invoice-history-loading-desktop.png) · [Error](artifacts/feature-020/invoice-history-error-desktop.png)

Continue with approved web features and the freelancer release checks under `DEP-02`. [Execution tracker](../../TODO.md)
