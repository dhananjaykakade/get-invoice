# FEATURE-021 · Freelancer payment tracking

Freelancers can mark a saved invoice paid or correct a mistaken mark from Invoice history. Show the payment status and due date on the ledger, with an accessible status filter and a direct row action. The Unpaid filter includes overdue invoices. Keep search and downloads in place. Use the existing Radix controls and flat ledger from the design guide, with text labels and mobile details instead of color-only signals.

Keep manual status in an append-only event table separate from the immutable invoice and file artifacts. Use the document UUID with its Clerk owner as the foreign key and RLS scope. An invoice with no balance due at publication starts paid. Remaining balances become overdue the day after the saved due date in UTC. No migration of existing snapshots is required.

Use a private authenticated PUT at the freelancer document payment route. Check origin, validate bounded input, and serialize each document's status update. Require the observed version for a state change so stale updates cannot overwrite newer choices. A repeated request for the current state is a no-op. Log only a redacted event on unexpected failure. No new dependencies.

Verify status boundaries and older invoices, duplicate and concurrent writes, correction, ownership denial, and byte-for-byte preservation of original downloads. Review responsive screenshots and test filters, success, error recovery and payment persistence in Playwright.
