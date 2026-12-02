# FEATURE-005 · Invoice review triage

The user approved applying the installed design guide to the current review screen and requested Playwright screenshots. Start from `c324754` on `feature/005-invoice-review-ui`. The signed-in queue uses five explicit sample invoices and a native detail sheet. Search, status filters, `invoice` query links, Account and the keyboard command palette are in use.

## Workflow and UI

A reviewer scans invoice readiness, sees the issue driving a blocked or warning status, then opens a review to compare evidence. Make **Review first blocker** the main action. Place it with a compact queue-level readiness summary. Keep the result count, search and status filters together directly above a ruled Radix table. Use the installed [root design guide](../../DESIGN.md) and [Airtable reference](../design-references/airtable/DESIGN.md) for aligned controls, flat surfaces, restrained emphasis, whitespace and short cell copy. Preserve the app’s paper, ink and teal identity.

Put the issue next to its status on each invoice. Keep invoice identity, USD total, status and issue readable on mobile, with period and secondary metadata in the sheet. Order the displayed findings by impact. Put expected and actual values on a ruled pair before the explanation. Use the existing dialog with a close control that stays visible while the sheet scrolls. Provide actionable text for an expired or invalid sample invoice link. Keep standard keyboard, touch, reduced-motion and safe-area behavior.

## Contracts and verification

The presentation layer derives counts and issue labels from the existing sample fixture. Preserve original amounts, findings, routes and authenticated entry. There are no new dependencies, API calls, database operations, uploads or mutations. The missing-link state resolves only against fixture IDs. The slice does not need idempotency or tenant migration changes.

Run TypeScript, build, unit, API and authenticated desktop/mobile Playwright regressions. Exercise search, filters, empty results, stale links, the first blocked invoice, discrepancy values, keyboard dismissal/focus return and 320px width. Capture the queue and open detail sheet from the running app in each viewport. Inspect the images and record results, limitations and the implementation commit.
