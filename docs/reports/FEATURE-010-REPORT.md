# FEATURE-010 · Client directory

Status **Completed for local development**. Branch `feature/010-client-directory`. Implementation commit `dbc2cb39f053b5b5254e1e93a0711eb3b9c41b09`.

## Workflow

**Clients** provides a searchable, status-filtered directory for the selected agency. Owners can create, edit, archive and restore a client. Billing members can look up the billing address, email and tax registration number. The edit form retains input on invalid or duplicate submissions. Archiving keeps the client ID and state for restoration. Invoice Designer can copy active records into editable billing details.

The directory uses the workspace navigation and command palette, a Radix table, labeled inputs, and a native dialog. The phone layout keeps identity, status and action visible, with contact details in the dialog.

## Implementation

- `src/app/workspace/clients/` and `src/modules/clients/` implement the directory route, client validation, and persistence. Invoice Designer uses the same client shape when it copies billing details.
- `20261203000200_client_directory.sql` creates the agency-scoped table, case-insensitive unique names, restricted writes and audit action types. Revision checks and per-record locks protect concurrent edits. Updates commit with audit events. The app role cannot move or delete clients. Existing rows were preserved and no invoice backfill was needed.
- `GET` and `POST /api/invoices/clients?agency=…` reuse the session and tenant guards, same-origin checks, bounded JSON bodies and redacted errors. PostgreSQL RLS enforces the role boundary separately. There are no new packages or upload paths.

## Verification

- `pnpm run supabase migration up --local` applied the additive migration. `pnpm test:db` passed 50 restricted-role and existing database assertions.
- `pnpm test` passed 10 checks. `pnpm typecheck`, `pnpm build` and `pnpm test:api` passed. `pnpm audit` returned no known advisories.
- `pnpm test:ui` passed 15 tests across desktop and mobile. The shared invoice artifact case ran on desktop only.
- `pnpm test:ui --config test-results/feature-010-local.config.mjs --grep 'clients stay agency-scoped'` passed twice against `http://localhost:3000`, once per viewport. It covered keyboard and touch navigation, loading recovery, search, validation, duplicate names, stale edits, archival and restoration, the picker’s active-only behavior, billing reads, foreign IDs, audit events and an invoice snapshot that retains the original data after a client rename.

[Desktop directory](artifacts/feature-010/clients-desktop.png) · [Mobile directory](artifacts/feature-010/clients-mobile.png) · [Mobile edit dialog](artifacts/feature-010/edit-client-mobile.png)

## Next slice

Client records have stable IDs. The designer still evaluates billing rules by the invoice client name, so a renamed client may need a policy under the new name. The proposed next slice is to link client rules to stable IDs while preserving older policy references.
