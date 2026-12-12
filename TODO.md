# Execution tracker

P0 covers prerequisites and core correctness. P1 covers MVP delivery. P2 covers deferred work. Dependencies identify predecessor tasks.

## Freelancer web app

The [founder-locked architecture](docs/ARCHITECTURE.md) prioritizes completing and launching the freelancer web app. The web editor already supports direct Google onboarding, secure PDF and LaTeX downloads, saved billing contacts and per-line taxes. [Download verification](docs/reports/FEATURE-018-REPORT.md) · [Contact and tax verification](docs/reports/FEATURE-019-REPORT.md)

Continue with approved freelancer features and verify the web release under DEP-02. After the app attracts initial users, review actual usage and feedback with the founder under DEP-03. The founder decides when to begin the public API phase. Existing agency workflows and records stay supported.

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| GEN-01 | Share invoice generation across web and API | P0 | COMPLETED | ARCH-02, DRAFT-14 | One schema, validator, exact calculation path, template catalog, LaTeX renderer and generation service produce matching PDF and editable TeX from the same immutable validated snapshot and assets. Existing draft behavior and downloads pass regression checks. |
| GEN-02 | Deliver private artifacts | P0 | COMPLETED | GEN-01, DB-02 | Authorized web and API callers can retrieve both files and referenced images using document identifiers. Internal storage paths never appear in the public contract. Deny access across accounts and verify any download grants expire. |
| AUTH-05 | Register with Google and open the freelancer editor | P0 | COMPLETED | ARCH-02, AUTH-02, GEN-01, WEB-06 | A freelancer uses Google through Clerk to register or sign in and lands directly in the editor. Creation requires authentication. Company setup, tax registration, logo upload and payment setup are optional before the first invoice. Provisioned accounts keep access to the agency workspace. |
| WEB-07 | Create and download the first freelancer invoice | P0 | COMPLETED | AUTH-05, GEN-02, WEB-06 | Enter company and client details, edit line items and totals, optionally add a logo and colors, choose professional templates and see a live preview. Download a watermark-free PDF and editable TeX with access to referenced assets. |
| WEB-08 | Introduce Get Invoice on the public landing page | P1 | COMPLETED | AUTH-05 | Show an animated invoice workflow with pause and reduced-motion support, plus a labeled interactive sample. Give freelancers a direct route to the editor and preserve agency sign-in. |
| WEB-09 | Polish the freelancer invoice form with Astryx | P1 | COMPLETED | AUTH-05 | Freelancers can navigate billing sections, enter invoice details and preview the invoice on desktop and mobile. Existing validation and agency editing remain compatible. |
| WEB-10 | Show invoice field examples to first-time freelancers | P1 | COMPLETED | WEB-09 | Explain what belongs in the invoice fields with fictional placeholders and short hints. Keep examples out of invoice data and preview requests. [Report](docs/reports/FEATURE-017-REPORT.md) |
| WEB-11 | Calculate invoice tax with country references | P1 | COMPLETED | WEB-06 | Offer verified country references and manual rates. Apply explicit line-item rates and render the same amounts in PDF, LaTeX and preview. |
| WEB-12 | Save freelancer company and client details | P1 | COMPLETED | WEB-07 | Save and reuse private, account-scoped contacts in the worksheet. [FEATURE-019](docs/reports/FEATURE-019-REPORT.md) |
| WEB-13 | Select and calculate tax on individual line items | P1 | COMPLETED | WEB-11 | Search country references, enter custom rates and show split GST amounts consistently. [FEATURE-019](docs/reports/FEATURE-019-REPORT.md) |
| WEB-14 | Find and re-download saved freelancer invoices | P1 | COMPLETED | WEB-07 | Find saved invoices by number or client. Download original artifacts on desktop and mobile with Clerk ownership checks. [FEATURE-020](docs/reports/FEATURE-020-REPORT.md) |
| PRO-02 | Track invoice payments | P1 | COMPLETED | WEB-14 | Mark invoices paid or correct the status, filter unpaid and overdue invoices, and preserve an audit trail. [FEATURE-021](docs/reports/FEATURE-021-REPORT.md) |
| PRO-03 | Send on-demand payment reminders | P1 | COMPLETED | PRO-02 | Review and confirm an email to the saved client on an eligible invoice. Prevent duplicate sends and record the outcome. [FEATURE-022](docs/reports/FEATURE-022-REPORT.md) |
| WEB-15 | Hold agency sign-in for the freelancer launch | P1 | COMPLETED | AUTH-05, WEB-08 | Explain availability at the agency sign-in URL. Close new agency email-code sign-in by default while keeping a private opt-in and the freelancer entry. [FEATURE-023](docs/reports/FEATURE-023-REPORT.md) |

## Hosted API and developer tools

Start this phase after DEP-03. Define the versioned API contract before wiring its adapter, then verify hosted operation, deliver developer tools and measure costs before setting free limits. Priorities below apply within this phase.

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| DEV-01 | Specify the hosted REST contract in OpenAPI | P0 | NOT STARTED | DEP-03, GEN-01, GEN-02 | Describe the HTTPS `/v1/` contract for structured JSON, API key auth, validation, document delivery, idempotency, usage limits and consistent error codes. Establish executable examples and shared schema checks. |
| API-02 | Manage and authenticate API keys | P0 | NOT STARTED | DEP-03, ARCH-02, AUTH-05 | Account owners can create, rotate and revoke credentials. Show the secret at creation, keep stored verifiers and logs free of the raw key, and enforce server-side account scope. |
| API-03 | Implement hosted `/v1/` invoice generation and downloads | P0 | NOT STARTED | DEV-01, API-02, GEN-02 | Accept authenticated structured JSON and use the shared engine for PDF and TeX. Equivalent retries return the same result, concurrent submissions with a scoped key do not duplicate work, and conflicting key reuse returns an actionable error. |
| API-04 | Enforce hosted rate limits and capture usage | P0 | NOT STARTED | API-03 | Enforce consistent bounds across app instances. Return documented limit errors with retry guidance where applicable. Count completed generations separately from retries and failures. |
| INF-03 | Operate the API and renderer on Get Invoice infrastructure | P0 | NOT STARTED | INF-02, API-03, API-04 | Staging serves `/v1/` over HTTPS with an isolated renderer, private artifact storage, environment separation, monitoring and recovery checks. |
| COST-01 | Measure rendering costs and set free fair-use limits | P1 | NOT STARTED | INF-03, API-04 | Measure real rendering, storage and delivery costs for representative invoices. Set and publish understandable limits based on those measurements. Preserve useful free access, full document quality and watermark-free output. |
| DEV-02 | Provide an API playground | P1 | NOT STARTED | API-04, DEV-01 | Developers can try a synthetic request, inspect success and error responses and retrieve PDF and TeX without exposing credentials or private data. |
| DEV-03 | Provide the JavaScript and TypeScript SDK | P1 | NOT STARTED | API-03, DEV-01 | A tested integration authenticates, handles retry and error responses, and retrieves both artifacts against the versioned contract. |
| DEV-04 | Provide the Python SDK | P1 | NOT STARTED | API-03, DEV-01 | A tested integration authenticates, handles retry and error responses, and retrieves both artifacts against the versioned contract. |
| DEV-05 | Provide the Go SDK | P1 | NOT STARTED | API-03, DEV-01 | A tested integration authenticates, handles retry and error responses, and retrieves both artifacts against the versioned contract. |
| DEV-06 | Publish quickstarts and error documentation | P1 | NOT STARTED | DEV-01, API-04, DEV-03, DEV-04, DEV-05 | Copy-paste REST and SDK examples run against the documented contract. The error reference explains validation, auth, throttling and retry behavior using test integration examples. |

## Project initialization

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| INIT-01 | Inspect workspace and Git state | P0 | COMPLETED | — | Inspection is recorded in the feature plan. |
| INIT-02 | Create foundation and handoff | P0 | COMPLETED | INIT-01 | Build, type checks, tracker and HTTP tests pass and report records results. |

## Architecture

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| ARCH-01 | Choose system and data boundaries | P0 | COMPLETED | INIT-01 | Architecture and decisions cover isolation, exact arithmetic and integrations. |
| ARCH-02 | Reconcile the codebase with Get Invoice’s locked decisions | P0 | COMPLETED | ARCH-01, RULE-05, DRAFT-14 | Architecture, decision records and the tracker document what to reuse, preserve, implement and defer. The founder approved the revised backlog. |

## Infrastructure

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| INF-01 | Configure local Supabase test project | P0 | COMPLETED | INIT-02 | Local project resets the versioned provider schema without production credentials. |
| INF-02 | Run required checks in CI | P0 | NOT STARTED | INIT-02 | Clean checkout uses the lockfile and passes the build, typecheck, unit tests and applicable API, database and Playwright checks. |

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
| DRAFT-12 | Compile and preserve LaTeX invoice drafts | P1 | COMPLETED | DB-02, API-01 | Tenant-scoped templates, draft policy checks, isolated rendering, immutable versions and private PDF, TeX and ZIP downloads. |
| DRAFT-13 | Add Statement, Compact and Classic invoice layouts | P1 | COMPLETED | DRAFT-12, WEB-06 | Each layout previews, exports and can be saved as an agency template. Existing draft versions retain their files. |
| DRAFT-14 | Explain Overleaf compilation for LaTeX downloads | P1 | COMPLETED | DRAFT-12 | Version history and new source ZIPs explain XeLaTeX, the main document and referenced images. |

## Automated testing

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| TEST-01 | Establish foundation checks | P0 | COMPLETED | INIT-01 | Tracker integrity and live health contract pass, including negative cases. |
| TEST-02 | Exercise designer tenant access against real PostgreSQL | P0 | COMPLETED | DB-02 | Restricted-role SQL tests and authenticated requests cover cross-agency reads, writes and foreign references, plus draft immutability. |
| TEST-03 | Verify generation parity, replay and isolation | P0 | NOT STARTED | TEST-02, WEB-07, API-04 | Web and API callers with equivalent validated input produce the same totals, template and asset references in both formats. Exercise real-role isolation, concurrent retries, generation failures and legacy draft access. |

## UI testing

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| UI-01 | Run Playwright at first product screen | P0 | COMPLETED | WEB-01 | Desktop and mobile authentication journeys run in a browser with synthetic screenshots. |
| UI-03 | Verify workspace search, status filters and review dialogs | P1 | COMPLETED | WEB-03, UI-01 | Playwright covers keyboard and touch interactions and records synthetic screenshots. |
| UI-05 | Verify the updated invoice queue and comparison sheet | P1 | COMPLETED | WEB-05, UI-03 | Playwright captures desktop and mobile queue and detail views and verifies the narrow layout and unavailable-link recovery. |
| UI-06 | Verify the invoice designer and generated files | P1 | COMPLETED | WEB-06, UI-05 | Playwright captures desktop and mobile screens and checks render recovery, pagination, totals, history and downloads against generated documents. |
| UI-07 | Verify the freelancer’s first invoice in Playwright | P0 | COMPLETED | WEB-07, UI-06 | Exercise registration, direct editor access, optional logo and branding, live preview, validation and render recovery, and both downloads. Review desktop and mobile screenshots with synthetic data. |
| UI-08 | Verify developer tools in Playwright | P1 | NOT STARTED | DEV-02, API-02 | Verify accessible key management and playground interactions at desktop and mobile sizes, including validation, errors and artifact retrieval. |

## Security

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| SEC-01 | Upgrade Next to a patched release and audit dependencies online | P0 | COMPLETED | INIT-02 | Review pinned dependency advisories and record remediation before deployment. |
| SEC-03 | Review hosted generation and onboarding security | P0 | NOT STARTED | INF-03, TEST-03, UI-07, UI-08 | Verify account and key isolation, signup protections, CSRF on cookie writes, artifact access, upload bounds, renderer isolation, quotas, concurrency and redacted logs. |
| SEC-04 | Review the freelancer web release security | P0 | NOT STARTED | SEC-01, UI-07, WEB-12 | Verify production sign-in, session and origin checks, contact and artifact isolation, upload limits, renderer bounds and redacted logs. |

## Deployment

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| DEP-02 | Verify and launch the freelancer web app | P0 | IN PROGRESS | INF-02, SEC-04, WEB-12, WEB-13, WEB-14, PRO-02, PRO-03, WEB-15 | Approved web features pass staging smoke tests for Google sign-in, saved contacts, invoice generation, history, payment status and private downloads. Verify the agency sign-in hold, configured reminder sender and relay, monitoring, restore and rollback before release. [Local evidence and remaining checks](docs/reports/FEATURE-024-REPORT.md) |
| DEP-03 | Review adoption and approve the API phase | P0 | NOT STARTED | DEP-02 | Review real usage and feedback from initial web users. Record the founder's decision to begin the hosted API phase. |
| DEP-01 | Verify the hosted API for release | P1 | NOT STARTED | DEP-03, SEC-03, COST-01, DEV-06 | Staging passes hosted API smoke tests, restore and rollback checks. Monitoring, published limits and free, watermark-free downloads are verified. |

## Deferred agency and Pro work

These entries preserve the earlier agency roadmap and future product options. The founder can approve individual freelancer web follow-ups during the web phase. Existing agency features and saved history remain supported.

| ID | Description | Priority | Status | Dependencies | Acceptance criteria |
| --- | --- | --- | --- | --- | --- |
| INV-06 | Invoice entry and original-file import | P2 | NOT STARTED | DEP-01, CLIENT-04 | Preserve sources, require review of extraction and retain exact amounts. |
| TIME-07 | Import approved timesheet CSVs | P2 | NOT STARTED | DEP-01, CLIENT-04 | Validate rows, flag ambiguous mappings and deduplicate retries. |
| REC-08 | Reconcile invoice lines and time | P2 | NOT STARTED | INV-06, TIME-07 | Explain mismatched hours, rates and amounts using exact units. |
| CHECK-09 | Evaluate client submission readiness | P2 | NOT STARTED | RULE-05, REC-08 | Expose PO and document failures, warnings, resolution and run history. |
| PACK-10 | Generate submission packets | P2 | NOT STARTED | CHECK-09 | Scoped export includes original evidence, summary and revision manifest. |
| SEC-02 | Review security of the deferred agency workflows | P2 | NOT STARTED | TEST-02, PACK-10 | Verify CSRF, authorization, upload limits, redaction and signed object access. |
| OPS-11 | Subscriptions, usage and agency history | P2 | NOT STARTED | PACK-10 | Idempotent billing events update entitlements and auditable usage. |
| DEBT-01 | Benchmark large document imports | P2 | NOT STARTED | INV-06, TIME-07 | Measure size and duration limits; decide whether background work is needed. |
| PRO-01 | Expand invoice history management | P2 | NOT STARTED | WEB-14 | Users can manage invoice history while preserving immutable snapshots and artifacts. |
| PRO-07 | Schedule payment reminders | P2 | NOT STARTED | PRO-03 | Users can configure and stop scheduled reminders. Verify duplicate protection and recheck payment status before scheduled delivery. |
| PRO-04 | Create recurring invoices | P2 | NOT STARTED | WEB-07 | A configured schedule creates each intended invoice once. |
| PRO-05 | Expand collaboration for teams | P2 | NOT STARTED | DEP-01 | Approved roles can collaborate with account-scoped permissions and auditable changes. |
| PRO-06 | Add advanced integrations | P2 | NOT STARTED | DEP-01 | Approved integrations use least-privilege access and traceable retries. |
