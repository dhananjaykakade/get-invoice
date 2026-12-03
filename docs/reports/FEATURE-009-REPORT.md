# FEATURE-009 · Owner-managed agency memberships

Status **Completed for local development**. Branch `feature/009-agency-memberships`. Implementation commit `b9fc0a3698074fb4760cad31db5f03cdb523be6e`.

## Workflow

From **Members**, an agency owner can grant billing access to an existing verified account by email. The roster labels the owner, billing role and access state. Confirming revocation removes agency access on subsequent requests, and restoring access reactivates the same row. The confirmation dialog keeps cancellation as the default focus and returns focus to the row when dismissed. Members who have billing access can work in Invoice designer and see an owner-access message in Members.

## Implementation

- `src/app/workspace/members/` and `src/modules/agencies/` supply the responsive roster, forms, API validation and persistence. The page uses Radix controls and the existing workspace navigation, command palette and tokens.
- `GET` and `POST /api/invoices/memberships?agency=…` share the existing verified session, private responses and same-origin write checks. The request limit is per actor and server process. Application logs store request IDs for unexpected errors without account emails.
- `20261203000100_agency_memberships.sql` adds owner-gated list and mutation functions and three audit event types. It uses existing RLS, retains membership rows, protects owners, and keeps account-directory reads behind the narrow functions. Membership writes serialize per agency. Repeated requests for the same state do not add audit events. The event and access change commit together. No dependencies or existing artifacts changed.

See the [feature plan](../plans/FEATURE-009.md), [API](../API.md) and [database contract](../DATABASE.md).

## Verification

- `pnpm run supabase migration up --local` applied the additive change to the existing local stack.
- `pnpm test` passed 10 tests and `pnpm typecheck` passed. `pnpm test:db` passed 36 assertions including owner-only roster access, foreign agency and target denial, protected owner rows, direct access denial and audited state transitions.
- `pnpm build`, `pnpm test:api` and `pnpm audit` passed. The registry reported no known dependency vulnerabilities.
- `pnpm test:ui` passed 13 tests. The shared invoice artifact case runs on desktop only. A second run against the development app at `http://localhost:3000` passed both membership tests, including an injected roster failure and retry, keyboard and touch navigation, missing accounts and retained input, grant and repeat grant, cancellation, revocation from a separate active session and restoration.

[Desktop roster](artifacts/feature-009/agency-members-desktop.png) · [Mobile roster](artifacts/feature-009/agency-members-mobile.png) · [Mobile revoke confirmation](artifacts/feature-009/revoke-membership-mobile.png)

## Boundaries and next slice

Granting access requires an existing confirmed email account. Invitations, ownership transfer, billing role changes and broader agency settings are outside this slice. Client management is the next proposed slice, pending approval.
