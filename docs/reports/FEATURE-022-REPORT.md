# FEATURE-022 · Freelancer payment reminders

**Completed for local development.** Branch `feature/022-freelancer-payment-reminders`. Implementation commit `909b2a865ef5be7d465d4ab5e9dfbded044f467c`.

## Workflow

- In Invoice history, **Remind client** opens a preview with the saved billing email, subject, balance and due date. The freelancer confirms the exact message before sending. Paid invoices are ineligible. For a saved invoice without a valid client email, the dialog explains what is missing.
- The dialog reuses the existing Radix primitives, styles and focus handling. Loading, sending, accepted delivery, unavailable delivery and known or ambiguous failures have separate states.
- The reminder is plain text. It includes no attachment or download link. Invoice documents and payment event history retain their existing storage and download workflows.

## Contracts and review

- The private [reminder route](../../src/app/api/freelancer/documents/%5Bid%5D/reminder/route.ts) delegates preview, reservation and final state updates to the [freelancer reminder service](../../src/modules/freelancer/reminders.ts). The route uses a verified Clerk owner, no-store responses, same-origin writes, typed UUID input and bounded JSON. Unexpected errors log a redacted request ID. Neither the recipient nor message is copied into the reminder record.
- The [migration](../../supabase/migrations/20261207000400_freelancer_invoice_reminders.sql) adds attempt records with row-level ownership policies, a composite invoice reference and account-scoped idempotency keys. Account and document locks serialize reservation with other attempts and current payment status checks. The same key never sends again. Pending, accepted and unconfirmed attempts prevent another send on that invoice within 24 hours. Each account can reserve up to 20 attempts per hour. Ambiguous delivery is never retried automatically.
- [The mail adapter](../../src/modules/freelancer/reminder-mail.ts) adds Nodemailer 10.6.4 under MIT-0 with no new transitive packages. Live SMTP requires TLS, uses server-only settings and disables file and URL content. Local development and browser verification route synthetic mail to loopback Mailpit. No dependencies were added to the UI. [SMTP configuration](https://nodemailer.com/smtp)

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (12 checks), `pnpm test:api` (1 check), `pnpm test:db` (108 assertions) and `pnpm audit` (0 known advisories) passed. The database tests exercised the restricted role and rejected foreign invoices, cross-account visibility and terminal state edits.
- Six targeted Playwright cases passed across desktop and mobile using Clerk development accounts, local Supabase, Mailpit and the Docker renderer. Tests checked preview and cancellation, eligible unpaid and overdue invoices, paid and missing-email restrictions, a simulated delivery rejection, successful sends with expected Mailpit contents, retry and concurrent duplicate protection, and signed-out and cross-account denial. Both agency draft and download checks passed.
- The local browser command was `pnpm test:ui --config test-results/feature-014-local.config.mjs --output test-results/feature-022 --grep 'payment reminders send|new verified freelancer|the editor renders, validates and downloads an agency draft'` with Docker Desktop's Linux context. The ignored config selects the local Chrome channel and development settings. Both reminder cases passed again for the final screenshot review.
- [Desktop reminder](artifacts/feature-022/freelancer-reminder-desktop.png) · [Mobile reminder](artifacts/feature-022/freelancer-reminder-mobile.png)

Live delivery still requires a verified sender and SMTP relay. Confirm the production relay during the web release checks under `DEP-02`. Mail service acceptance is the tracked result. Scheduled reminders remain under `PRO-07`. [Execution tracker](../../TODO.md)
