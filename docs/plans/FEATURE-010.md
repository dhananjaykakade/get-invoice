# FEATURE-010 · Client directory

Approved after FEATURE-009. Branch `feature/010-client-directory` from `0f50c07`.

## Workflow and design

An agency owner saves reusable client billing details and keeps the directory current. Active billing members can search and read records. The **Clients** page uses the shared workspace navigation, a Radix table with restrained dividers, a search field, and one **Add client** action. A native dialog edits the name, billing address, email and tax registration number. Archive preserves the record and offers restoration. At phone widths, keep the client identity, status and action visible.

Invoice Designer lets either role copy active client details into the current draft. Copying is explicit and uses the existing editable fields. Existing invoices and name-based policy matching use their current snapshot and name. Linking rules to stable client IDs is the next slice, so a client rename may require a policy for its new name.

## Storage, API and security

Add `invoice_workbench.clients` with an agency-scoped primary key, case-insensitive unique names, state and an integer revision. Owner writes use optimistic concurrency. Each real change and its audit event commit together. Owner-only mutation and active member reads are enforced by the server and RLS. No public storage, destructive delete, backfill or dependency changes are needed.

Use authenticated `GET` and same-origin `POST /api/invoices/clients?agency=…`. Validate the same billing fields the invoice editor accepts. Limit writes like membership mutations. Preserve input after validation, duplicate or stale revision failures. No invoice payload changes are needed.

## Verification

Verify directory creation, search, edit, archive, restore, invoice copying and saved snapshot isolation in local Playwright. Exercise keyboard and touch navigation, loading, failures, duplicates, billing-member access, and cross-agency requests. Verify RLS with the restricted PostgreSQL role and capture desktop and mobile screenshots with synthetic data.
