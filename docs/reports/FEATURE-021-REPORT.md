# FEATURE-021 · Freelancer payment tracking

**Completed for local development.** Branch `feature/021-freelancer-payment-tracking`. Implementation commit `ec109e14ea37dbc02ce79ecd4ed8b6cc514f31c9`.

## Workflow

- Invoice history displays the saved due date and Paid, Unpaid or Overdue status. The Unpaid filter includes overdue invoices. An open invoice becomes overdue the day after its saved due date in UTC. An invoice published with no amount due appears paid.
- **Mark paid** records a manual change. **Mark unpaid** corrects it. The ledger confirms a status after the server saves it and keeps the previous status on failure. A cleared row returns keyboard focus to the filter.
- The payment feature tracks status. Billing amounts and original PDF, LaTeX and ZIP bytes remain immutable.

## Contracts and security

- The migration adds an append-only payment event table referencing the owner's saved document by composite key. Existing invoices derive their starting status from the published balance. No historical snapshots or attachments are rewritten.
- The private payment route verifies the Clerk owner and request origin, validates a bounded JSON body and uses the restricted database role. A document-scoped lock serializes appends. The current version blocks stale changes, and retries that request the existing state do not create an event. The route neither accepts an account override nor logs document contents. No new dependencies or outside integrations are required.

## Verification

- Type check, production build, 12 unit checks, the HTTP integration check and dependency audit passed. The migration applied locally and all 98 database assertions passed, including owner isolation, the composite foreign key and append-only grants.
- Playwright used development Clerk accounts, local Supabase and the Docker renderer. Desktop and mobile verified Paid, Unpaid and Overdue filters, the already-settled case, failure recovery, reload persistence, correction, concurrent retries, stale writes and signed-out or cross-account denial. The checks compared the original PDF, LaTeX and ZIP with downloads after status changed. Both agency draft and download regression checks passed.
- Run the four-case browser selection with `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'new verified freelancer|the editor renders, validates and downloads an agency draft'`. The ignored config selects the local Chrome channel and supplies Clerk development credentials. Both freelancer cases passed again in the final screenshot run.
- [Desktop payment tracking](artifacts/feature-021/freelancer-payments-desktop.png) · [Mobile payment tracking](artifacts/feature-021/freelancer-payments-mobile.png) · [Desktop overdue filter](artifacts/feature-021/freelancer-overdue-desktop.png) · [Mobile overdue filter](artifacts/feature-021/freelancer-overdue-mobile.png)

Continue approved freelancer work and the web release checks under `DEP-02`. [Execution tracker](../../TODO.md)
