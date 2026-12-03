# Execution tracker

P0 = prerequisite or core correctness. P1 = pilot delivery. P2 = later optimization. Dependencies identify predecessor tasks.

## Project initialization

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| INIT-01 | Inspect workspace and Git state | P0 | COMPLETED | — | Inspection is recorded in the feature plan. |
| INIT-02 | Create foundation and handoff | P0 | COMPLETED | INIT-01 | Build, type checks, tracker and HTTP tests pass and report records results. |

## Architecture

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| ARCH-01 | Choose system and data boundaries | P0 | COMPLETED | INIT-01 | Architecture and decisions cover isolation, exact arithmetic and integrations. |

## Infrastructure

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| INF-01 | Configure local Supabase test project | P0 | COMPLETED | INIT-02 | Local project resets the versioned provider schema without production credentials. |
| INF-02 | Run required checks in CI | P1 | NOT STARTED | INIT-02 | Clean checkout builds and tests with the lockfile. |

## Database

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| DB-01 | Version foundational identity schema | P0 | COMPLETED | INF-01 | Auth schema replays using the pinned local stack and checks unique identities and restricted access. |
| DB-02 | Add agencies and tenant memberships | P0 | COMPLETED | DB-01 | Designer memberships and real restricted-role policies reject cross-agency reads and writes. |

## Authentication

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| AUTH-02 | FEATURE-002 verified sessions | P0 | COMPLETED | DB-01 | Sign-in and sign-out work, invalid or expired sessions fail, and protected operations require identity. |
| AUTH-04 | Restore localhost code delivery and setup guidance | P0 | COMPLETED | AUTH-02, INF-01 | A provisioned local identity receives a code in Mailpit and reaches the workspace. Temporary provider failures show a recovery message. |

## Backend

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| API-01 | Implement validated request and error boundary | P0 | COMPLETED | AUTH-02 | Malformed inputs and unauthorized requests produce stable errors and redacted logs. |

## Frontend

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| WEB-01 | Deliver accessible authentication screens with FEATURE-002 | P0 | COMPLETED | INIT-02 | Keyboard and mobile flows cover success, pending and failure. |
| WEB-03 | Deliver the signed-in invoice review workspace UI | P1 | COMPLETED | WEB-01, AUTH-02 | Clearly labeled sample queue, comparison sheet and command search work on desktop and mobile. |
| WEB-04 | Refine sign-in and the review queue with shared Radix controls | P1 | COMPLETED | WEB-03, AUTH-04 | Desktop and mobile screenshots verify hierarchy, visible focus and legibility. Existing authentication and workspace interactions pass Playwright. |
| WEB-05 | Apply the installed design guide to invoice triage | P1 | COMPLETED | WEB-04 | Show the lead finding next to each status and open the first blocker from the queue. |
| WEB-06 | Build the invoice designer | P1 | COMPLETED | WEB-05, DRAFT-12 | Responsive editor, compiled preview, expected and actual values, and draft history reuse the workspace design system. |

## Core functionality

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| AGENCY-03 | Owner-managed agency memberships and tenant policies | P0 | COMPLETED | AUTH-02, DB-02 | Owners can grant, revoke and restore billing access. Unauthorized roster reads and writes are denied, and real access changes are audited. |
| CLIENT-04 | Client management | P0 | COMPLETED | AGENCY-03 | Owners maintain and archive only their agency’s clients. Billing members can look up and copy active billing details into drafts. |
| RULE-05 | Client directory requirements | P0 | COMPLETED | CLIENT-04 | Version PO, approved-hours and supporting-document rules by client ID. Preserve name-based policies and historical invoice references. |
| INV-06 | Invoice entry and original-file import | P0 | NOT STARTED | CLIENT-04 | Preserve sources, require review of extraction and retain exact amounts. |
| TIME-07 | Import approved timesheet CSVs | P0 | NOT STARTED | CLIENT-04 | Validate rows, flag ambiguous mappings and deduplicate retries. |
| REC-08 | Reconcile invoice lines and time | P0 | NOT STARTED | INV-06, TIME-07 | Explain mismatched hours, rates and amounts using exact units. |
| CHECK-09 | Evaluate client submission readiness | P0 | NOT STARTED | RULE-05, REC-08 | Expose PO and document failures, warnings, resolution and run history. |
| PACK-10 | Generate submission packets | P1 | NOT STARTED | CHECK-09 | Scoped export includes original evidence, summary and revision manifest. |
| OPS-11 | Subscriptions, usage and agency history | P2 | NOT STARTED | PACK-10 | Idempotent billing events update entitlements and auditable usage. |
| DRAFT-12 | Compile and preserve LaTeX invoice drafts | P1 | COMPLETED | DB-02, API-01 | Tenant-scoped templates, draft policy checks, isolated rendering, immutable versions and private PDF, TeX and ZIP downloads. |
| DRAFT-13 | Add Statement, Compact and Classic invoice layouts | P1 | COMPLETED | DRAFT-12, WEB-06 | Each layout previews, exports and can be saved as an agency template. Existing draft versions retain their files. |
| DRAFT-14 | Explain Overleaf compilation for LaTeX downloads | P1 | COMPLETED | DRAFT-12 | Version history and new source ZIPs explain XeLaTeX, the main document and referenced images. |

## Automated testing

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| TEST-01 | Establish foundation checks | P0 | COMPLETED | INIT-01 | Tracker integrity and live health contract pass, including negative cases. |
| TEST-02 | Exercise designer tenant access against real PostgreSQL | P0 | COMPLETED | DB-02 | Restricted-role SQL tests and authenticated requests cover cross-agency reads, writes and foreign references, plus draft immutability. |

## UI testing

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| UI-01 | Run Playwright at first product screen | P0 | COMPLETED | WEB-01 | Desktop and mobile authentication journeys run in a browser with synthetic screenshots. |
| UI-03 | Verify workspace search, status filters and review dialogs | P1 | COMPLETED | WEB-03, UI-01 | Playwright covers keyboard and touch interactions and records synthetic screenshots. |
| UI-05 | Verify the updated invoice queue and comparison sheet | P1 | COMPLETED | WEB-05, UI-03 | Playwright captures desktop and mobile queue and detail views and verifies the narrow layout and unavailable-link recovery. |
| UI-06 | Verify the invoice designer and generated files | P1 | COMPLETED | WEB-06, UI-05 | Playwright captures desktop and mobile screens and checks render recovery, pagination, totals, history and downloads against generated documents. |

## Security

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| SEC-01 | Upgrade Next to a patched release and audit dependencies online | P0 | COMPLETED | INIT-02 | Review pinned dependency advisories and record remediation before deployment. |
| SEC-02 | Review pilot security controls | P0 | NOT STARTED | TEST-02, PACK-10 | Verify CSRF, authorization, upload limits, redaction and signed object access. |

## Deployment

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| DEP-01 | Prepare staging and pilot release | P1 | NOT STARTED | SEC-01, SEC-02, INF-02 | Staging passes smoke, restore and rollback checks; configure monitoring. |

## Technical debt

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| DEBT-01 | Benchmark large document imports | P2 | NOT STARTED | INV-06, TIME-07 | Measure size and duration limits; decide whether background work is needed. |
