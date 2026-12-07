# FEATURE-022 · Freelancer payment reminders

## User workflow and design

Freelancers can open a reminder for an unpaid or overdue invoice, review the recipient and exact message, and confirm sending. Use the history ledger and an accessible Radix dialog. Keep the current invoice, payment actions and private downloads in place. Use the saved bill-to email and show an actionable state when the invoice has no recipient.

The installed reference and the existing mark-paid interaction informed the focused confirmation pattern. Use the existing field, callout, button and focus styles. **Send reminder** is the primary action in the dialog. Support Escape, focus return and a scrollable dialog on narrow or short screens. Show a skeleton when loading the preview and keep the preview visible while sending or reporting a failure.

## Delivery and storage

Send plain-text reminders through a configured SMTP relay. Use the existing local Mailpit inbox for development and browser verification. Publish no attachment or private download link. A relay configuration is required for live delivery. On-demand delivery is this slice. Scheduled delivery and stopping recurring reminders remain a separate workflow.

Verify Clerk ownership and request origin on the write. Use immutable invoice details and the latest payment event. Reserve the attempt under account and document transaction locks, with an owner-scoped idempotency key, a daily invoice cooldown, and an account send bound. Only the request that made a new reservation may send. Preserve ambiguous outcomes as unconfirmed and never automatically resend them.

Use a private GET to preview and POST to confirm on the existing invoice document resource. Record each attempt in an additive, owner-scoped table using the restricted database role. The table stores its invoice reference, request key, timestamp and outcome. Existing documents require no backfill.

## Acceptance checks

Verify paid invoices, missing recipients, signed-out and foreign access, replay, duplicate attempts, explicit delivery failures, and Mailpit message contents. Review desktop/mobile dialog screenshots and confirm agency downloads still work.
