# Get Invoice architecture

## Founder-locked product direction

Get Invoice launches a free, watermark-free invoice creator for freelancers. Complete the approved web workflows, verify the web release and learn from real usage. The founder approves the transition to public API work after seeing initial user adoption. The later API remains a Get Invoice-operated HTTPS REST service under `/v1/`, built on the same generation engine. This release order supersedes the original API-first sequencing. [Decision records](DECISIONS.md) · [Execution tracker](../TODO.md)

| Area | Locked requirement |
| --- | --- |
| Deployment | Launch the web app first. In the later phase, operate the hosted API on Get Invoice infrastructure. Self-hosted distribution is deferred beyond the MVP. |
| Documents | Generate a professional PDF and an editable `.tex` file from the same validated, immutable invoice snapshot. Deliver artifacts securely without exposing internal storage paths. |
| Freelancer onboarding | Require registration and authentication before invoice creation. Keep registration short and take authenticated users directly to the editor. Company setup, tax registration, logo and payment configuration are optional before the first invoice. |
| Shared engine | Use one schema, validator, financial calculator, template catalog, LaTeX renderer and generation pipeline for the web app and the hosted API. |
| Free product | Protect output quality and keep invoices free of artificial watermarks. Measure actual rendering costs before setting transparent fair-use limits. |

## Target architecture

The web adapter uses an authenticated account session. The planned public `/v1/` adapter will authenticate API keys, accept structured JSON and use the same generation service. Both resolve the caller’s account server-side. Keep transport concerns and agency-specific compliance outside the shared render domain. Preserve the current Next.js and TypeScript foundation and reuse the existing exact-money calculations, controlled layouts and isolated XeLaTeX worker.

1. Validate invoice data and assets against the shared contract. Normalize values once and compute exact totals using the shared engine.
2. Capture an immutable input snapshot with the template and renderer revision and the exact assets used. Derive one LaTeX source from that snapshot and compile the PDF from the same source and assets. The editor’s live preview uses the same template and calculation path.
3. Publish the PDF and editable TeX only when the generation is complete. Deliver both through authorized endpoints or short-lived opaque download grants. Responses use public document identifiers and never reveal object keys or filesystem paths. Keep referenced branding images available securely so exported TeX can be compiled with them. Preserve the existing ZIP workflow for multi-file sources.

The freelancer editor includes company and client fields, line items and calculated totals, optional logo and colors, professional templates, live preview and PDF and TeX downloads. Use the existing design system. Make the first successful invoice the main flow. Use a finished invoice presentation for the new product flow and preserve the legacy agency draft presentation with its explicit draft labels.

The hosted API needs key creation, scoped authentication, rotation and revocation, along with consistent error codes and request IDs. Scope idempotency to the account and operation. An equivalent retry resolves to the existing generation, and conflicting input with the same key is rejected. Coordinate rate limits and usage across hosted instances. Usage tracking must distinguish retries and failures from completed generations. Track actual render, storage and delivery costs before setting free-plan limits. Keep the OpenAPI contract, playground, copy-paste examples, error reference and JavaScript/TypeScript, Python and Go SDKs tied to the same versioned contract and test integrations.

Hosting provider, storage configuration, job execution model, artifact retention, public resource paths under `/v1/` and fair-use thresholds are implementation decisions for future approved slices. Existing [internal routes](API.md) remain documented separately from the planned public API.

## Reconciliation with FEATURE-001 through FEATURE-011

| Current code or behavior | MVP disposition |
| --- | --- |
| `src/modules/invoices/domain.ts`, `latex.ts`, `renderer.ts` | Reuse the strict schema, minor-unit arithmetic, five allowlisted layouts and restricted worker. Put shared generation behind a service that both adapters can invoke. Keep existing error, artifact and renderer behavior for legacy drafts. |
| `generateDraft` in `src/modules/invoices/repository.ts` and `/api/invoices/*` | Retain the agency session endpoints, immutable snapshots, policy references and saved download bytes. The hosted adapter needs API key auth, explicit idempotency and secure artifact delivery. The current per-process limits and bounded database storage only cover the existing local workflow. |
| Supabase email-code sign-in; `/` leads to the agency workspace; Invoice Designer requires agency setup | Public signup is disabled today. Reuse verified sessions, add a short registration flow, and route signed-in freelancers to invoice creation with no separate company or agency setup step. Preserve existing users and workspace access. |
| Designer preview, calculated totals, PDF, TeX and source ZIP | Reuse the editor and document generation. Provide finished invoice output for freelancers and API callers. Preserve the existing draft flow and downloaded files. |
| Agency memberships, client directory, billing checks, review samples and version history | Keep the current workflows, tenant isolation, immutable data and regression coverage. Move original-file import, timesheets, reconciliation and submission packets out of the MVP critical path. Expanded history, payments, reminders, recurring invoices, teams and advanced integrations are later capabilities. |
| Local Docker, Supabase, Mailpit and Playwright | Keep the local development and regression setup. Hosted HTTPS, key lifecycle, production mail, artifact access, usage metering and limits need their own release checks. |

## Implemented foundation

One Next.js App Router application uses strict TypeScript and the Node runtime. `GET /api/health` returns HTTP 200, JSON `{"status":"ok"}` and `Cache-Control: no-store`. Unsupported writes receive 405. This process probe accepts no billing inputs and runs independently of Supabase Auth.

## Implemented authentication

The public home page leads to the freelancer flow. The agency workspace checks the user against the Auth server and redirects signed-out visitors to `/sign-in`. For the freelancer launch, this page shows that the agency workspace is coming soon. The server also closes agency code requests and verification by default. Private deployments can set `AGENCY_SIGN_IN_ENABLED=true` to restore the provisioned sign-in flow. Existing verified sessions and sign-out retain their behavior.

The sign-in and sign-out controls call same-origin JSON route handlers. A Next.js proxy scoped to `/workspace` allows the Supabase SSR client to rotate session cookies and pass the updated cookies to the server render. The workspace verifies the user independently of the proxy. Auth and workspace responses bypass shared caches.

Supabase Auth owns user IDs, unique email identities, OTPs and sessions in PostgreSQL. The pinned local CLI initializes the provider schema. `supabase/config.toml` and the versioned email template enable email-provider access for provisioned accounts, disable public signup and direct mail to Mailpit. The app holds no separate identity table. Local tests exercise `anon` and `authenticated` PostgreSQL roles and provision disposable accounts through the local admin API. The deployed app only requires the publishable API key.

| HTTP endpoint | Request and response |
| --- | --- |
| `POST /api/auth/code` | `{ email }` → `202` and `{ resendAfterSeconds: 60 }`. Provisioned addresses, unknown addresses and per-address cooldown share this response. |
| `POST /api/auth/verify` | `{ email, code }` → `200`, `{ ok: true }` and HTTP-only session cookies. Invalid, expired and reused codes return `401 INVALID_CODE`. |
| `POST /api/auth/sign-out` | `{}` → `200` and `{ ok: true }`. Revokes the current session’s refresh token and expires its local cookies. Safe to repeat after sign-out. |

Both agency code endpoints return `403 AGENCY_SIGN_IN_CLOSED` when sign-in is closed. Neither endpoint calls the identity provider in this mode.

The adapter caps JSON bodies at 2,048 bytes and matches the browser `Origin` against configured `APP_ORIGIN`. Error payloads use `error.code` and `error.requestId`, with the request ID also returned in `X-Request-Id`. Rejected origins receive `403`, malformed input receives `400`, oversized bodies receive `413`, unsupported media receives `415`, and global throttling or service unavailability returns `429` or `503`. The SDK uses host-only, same-site cookies and `Secure` with HTTPS. Operator and database credentials stay outside Next.js. Supabase owns rate limits and verification expiry.

`pnpm dev:local` discovers configuration from the pinned CLI and passes only the publishable key to Next.js. The elevated provisioning key stays in a separate local setup process. The sign-in screen links to Mailpit for the known loopback setup and offers setup guidance for missing configuration in development. Redacted 503 logs distinguish configuration failures from provider failures while callers keep the existing `AUTH_UNAVAILABLE` contract.

## Implemented workspace UI

`/workspace` renders a queue of read-only sample invoices. `/workspace/account` shows the verified account and the existing sign-out control. Each page requires a verified session. The shared workspace layout renders navigation, breadcrumbs and the command dialog. Search and status filters run in the browser against a fixed synthetic fixture. The `invoice` query parameter selects a known example and is cleared on dismissal without reloading the page. It never selects a stored or tenant-owned resource. The workspace has a route skeleton and an error boundary for session lookup failures.

The queue derives the blocker count, first blocked invoice and readiness descriptions from the sample findings. The detail sheet orders findings by impact without changing the fixture. Unknown invoice links show a dismissible message while the queue remains usable.

Shared styles live in `src/app/globals.css` and the workspace components use `src/modules/workspace/workspace.css`. [Design system](DESIGN.md).

## Implemented invoice designer

`/workspace/invoice-designer` uses the existing verified session and navigation. Its editor debounces a validated request to `/api/invoices/preview`, shows raster pages of the real LaTeX document, and keeps the last rendered page visible during further edits. The existing `/workspace` review queue still uses synthetic data. Designer findings evaluate the current saved client policy against the draft and entered evidence.

Structured invoice input flows through the domain validator, minor-unit totals, the controlled TeX template and the restricted XeLaTeX container. Poppler checks the PDF and produces preview pages. An authenticated save writes the invoice version, input, totals, policy reference, findings, PDF, TeX, ZIP and audit event in one PostgreSQL transaction. The private [database contract](DATABASE.md) covers tenant policies and content-based idempotency. The [invoice API](API.md) describes the operations and bounds.

Invoice layouts share the same line items, amount formatting and payment sections. The validated layout selects the generated heading and spacing. Rendering revisions are scoped to layouts, so adding Statement, Compact and Classic preserves repeat-save behavior for existing Ledger and Letterhead drafts.

Version history explains how to compile downloaded LaTeX in Overleaf. Newly generated source packages include the same workflow in `README.txt` alongside the exact `.tex` source and its referenced PNG files. Historical downloads still return the originally stored bytes.

## Implemented shared invoice generation

`src/modules/invoices/generation.ts` creates an immutable snapshot from the shared invoice schema. The server selects the presentation. The snapshot carries the normalized input and original image payloads, calculated totals, template settings and renderer revision. Preview and generation consume the same snapshot type. The worker normalizes referenced images, compiles the generated TeX and returns the PDF. The service exports that same `.tex` and packages it with the worker’s PNGs and XeLaTeX instructions.

The agency preview and save handlers use the `agency-draft` presentation and keep the `xelatex-2` and `xelatex-3` revisions used for version lookup. The finished presentation uses `xelatex-4` across the five layouts. Existing agency rules, version writes and authenticated downloads remain in the agency adapter. The freelancer editor, hosted `/v1/` adapter and hosted artifact delivery are tracked separately. [FEATURE-012 plan](plans/FEATURE-012.md)

## Implemented private invoice downloads

The finished invoice service publishes the validated snapshot, PDF, TeX and source ZIP as one immutable account-owned document. The database and service enforce account scope. The internal web endpoint checks the verified session on every download and serves the bytes using a document UUID. Future adapters can reuse the publication and retrieval service with an account resolved from their own verified identity. The current implementation uses bounded private PostgreSQL storage. Hosted storage and delivery infrastructure remain release work. Existing agency history and its download URLs still read the original version records. [Download contract](API.md#private-finished-invoice-downloads)

## Implemented freelancer onboarding

The public home page shows an interactive synthetic invoice and links to the freelancer editor and agency workspace entry. It can render without authentication or database access. A signed-out visitor who opens the freelancer editor is sent to the Clerk sign-in-or-up page. With Google enabled in the Clerk application, users can register or sign in using the same Google flow. The Clerk components use fixed redirects to `/freelancer/create` after sign-in or registration. That route and the read-only preview API verify the Clerk session server-side. The preview API checks the configured origin and renders the finished presentation through the shared generation service.

Clerk owns the freelancer identity. Preview keeps input in the editor. Publication stores finished artifacts under the verified Clerk user ID. Supabase owns agency email-code sessions, memberships and draft downloads. Agency and freelancer document access use separate row-level policy contexts. [FEATURE-018 plan](plans/FEATURE-018.md)

## Existing application boundary

The freelancer worksheet supplies Astryx text controls to the shared invoice field groups. The route loads Astryx’s precompiled styles and wraps the editor in its theme. The form continues to use the same validation, state, totals and authenticated preview API.

The shared field groups provide display-only examples and descriptions to the freelancer controls. The editor sends only its validated invoice state to the renderer.

The tax calculator uses country reference rates to fill editable line percentages on explicit user action. Every output uses the same post-discount, minor-unit calculation from the normalized invoice. The country selector supplies guidance. The input snapshot carries the selected tax label and actual line percentages.

Freelancers can copy private saved contacts into the worksheet. Copies are embedded in each invoice rather than resolved at render or download time. A line may select its tax treatment in the shared snapshot. The engine calculates and groups any split GST components before rendering finished output.

Freelancer invoice history reads summary fields from published snapshots under the verified Clerk account and existing row-level policy. Search runs over the bounded list of owned invoices. Downloads use the same authorized attachment route and stored bytes as the editor. [FEATURE-020 plan](plans/FEATURE-020.md)

Freelancer payment tracking adds an append-only status history for published invoices. The newest record determines the manual payment status. The ledger treats invoices published with no balance due as paid and derives overdue status from the saved due date and current UTC date. Payment events leave the original document and invoice amounts intact. [FEATURE-021 plan](plans/FEATURE-021.md)

Payment reminders use the saved bill-to email and balance from the immutable snapshot. Confirmation reserves one attempt after checking the latest payment status. Only that reservation can submit an email to the configured relay. The service records the outcome and treats an ambiguous acceptance as unconfirmed. Local development uses Mailpit over loopback. [FEATURE-022 plan](plans/FEATURE-022.md)

Use Server Components for agency views and Client Components only for interactions such as file selection and review. Route Handlers verify identity, authorize the agency and action, validate input and invoke a feature service. Keep repository access in server-only modules. A shared error adapter will map domain errors to stable JSON codes with a request ID. Use structured logs at request boundaries. Keep errors actionable without logging invoice or timesheet contents.

## Identity and data model

Agency memberships use verified Supabase user IDs. At `/workspace/members`, an active owner can see the roster and grant, revoke or restore billing access. Billing members prepare and review invoices. The Route Handler checks the selected agency against the verified session, and the restricted role calls owner-gated PostgreSQL functions to list or change memberships. The [feature plan](plans/FEATURE-009.md) records the permission matrix.

The workspace implements agencies, memberships, an agency-scoped client directory, private draft invoices, versioned rules and audit events. `/workspace/clients` lets owners maintain reusable billing details and billing members read them. Invoice Designer copies an active directory entry into editable draft fields and uses its stable ID to resolve current requirements. Manually entered clients still resolve the legacy policy by name. Invoice versions retain their original billing fields and exact policy reference. The shared compliance workflow still needs source imports, approved time entries, validation runs and submission packets. Scope tenant-owned records by `agency_id` and carry it into compound references to prevent cross-agency writes. Store currency and exact precision. Record timesheet precision and approval provenance. Unknown approval or ambiguous project mappings create issues for review.

## Deferred agency compliance workflow

1. Import the original invoice and source documents into tenant-private storage. Record a checksum, media type and uploader. Authorize object reads server-side before issuing short-lived links.
2. Parse validated input into separate normalized records. An idempotent transaction binds each import to its source and agency. Expose partial failures for retry and reconcile abandoned uploads.
3. Evaluate a snapshot of client rules against invoice data, approved time and evidence. Store inputs, rule versions and explained findings in an immutable run.
4. A reviewer resolves issues or supplies new evidence. Revalidation produces a new run. Export a packet referencing a successful eligible run and retain the exact manifest and audit event.

## Infrastructure and release plan

Start with the existing Node deployable and managed PostgreSQL. Deploy the isolated renderer under Get Invoice’s control and use private artifact storage with tenant-scoped access. Keep staging and production credentials and resources separate. Select synchronous or queued execution using render latency, failure rates and measured infrastructure costs. Payment-provider integration stays outside the MVP.

CI should run frozen dependency installation, type-check, tests and a production build. Add migration replay, real-role two-tenant checks, Playwright and rollback checks when the relevant surfaces exist. Before a live pilot, verify backup restoration, scoped access logs, dependency advisories and storage retention. A liveness probe and a future dependency readiness probe serve separate deployment decisions.

The [freelancer launch checks](plans/FEATURE-024.md) verify the public workflows against the production build locally and track staging acceptance separately. Record environment, revision and evidence for Google sign-in, rendering, the reminder relay, account isolation, monitoring and recovery before closing `DEP-02`.
