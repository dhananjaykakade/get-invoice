# Architecture

## Implemented foundation

One Next.js App Router application uses strict TypeScript and the Node runtime. `GET /api/health` returns HTTP 200, JSON `{"status":"ok"}` and `Cache-Control: no-store`. Unsupported writes receive 405. This process probe accepts no billing inputs and runs independently of Supabase Auth.

## Implemented authentication

`/` leads to `/workspace`. The workspace checks the user against the Auth server and redirects signed-out visitors to `/sign-in`. The sign-in and sign-out controls call same-origin JSON route handlers. A Next.js proxy scoped to `/workspace` allows the Supabase SSR client to rotate session cookies and pass the updated cookies to the server render. The workspace verifies the user independently of the proxy. Auth and workspace responses bypass shared caches.

Supabase Auth owns user IDs, unique email identities, OTPs and sessions in PostgreSQL. The pinned local CLI initializes the provider schema. `supabase/config.toml` and the versioned email template enable email-provider access for provisioned accounts, disable public signup and direct mail to Mailpit. The app holds no separate identity table. Local tests exercise `anon` and `authenticated` PostgreSQL roles and provision disposable accounts through the local admin API. The deployed app only requires the publishable API key.

| HTTP endpoint | Request and response |
| --- | --- |
| `POST /api/auth/code` | `{ email }` → `202` and `{ resendAfterSeconds: 60 }`. Provisioned addresses, unknown addresses and per-address cooldown share this response. |
| `POST /api/auth/verify` | `{ email, code }` → `200`, `{ ok: true }` and HTTP-only session cookies. Invalid, expired and reused codes return `401 INVALID_CODE`. |
| `POST /api/auth/sign-out` | `{}` → `200` and `{ ok: true }`. Revokes the current session’s refresh token and expires its local cookies. Safe to repeat after sign-out. |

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

## Planned application boundary

Use Server Components for agency views and Client Components only for interactions such as file selection and review. Route Handlers verify identity, authorize the agency and action, validate input and invoke a feature service. Keep repository access in server-only modules. A shared error adapter will map domain errors to stable JSON codes with a request ID. Use structured logs at request boundaries. Keep errors actionable without logging invoice or timesheet contents.

## Identity and data model

Agency memberships use verified Supabase user IDs. At `/workspace/members`, an active owner can see the roster and grant, revoke or restore billing access. Billing members prepare and review invoices. The Route Handler checks the selected agency against the verified session, and the restricted role calls owner-gated PostgreSQL functions to list or change memberships. The [feature plan](plans/FEATURE-009.md) records the permission matrix.

The workspace implements agencies, memberships, an agency-scoped client directory, private draft invoices, versioned rules and audit events. `/workspace/clients` lets owners maintain reusable billing details and billing members read them. Invoice Designer copies an active directory entry into editable draft fields and uses its stable ID to resolve current requirements. Manually entered clients still resolve the legacy policy by name. Invoice versions retain their original billing fields and exact policy reference. The shared compliance workflow still needs source imports, approved time entries, validation runs and submission packets. Scope tenant-owned records by `agency_id` and carry it into compound references to prevent cross-agency writes. Store currency and exact precision. Record timesheet precision and approval provenance. Unknown approval or ambiguous project mappings create issues for review.

## Planned workflow

1. Import the original invoice and source documents into tenant-private storage. Record a checksum, media type and uploader. Authorize object reads server-side before issuing short-lived links.
2. Parse validated input into separate normalized records. An idempotent transaction binds each import to its source and agency. Expose partial failures for retry and reconcile abandoned uploads.
3. Evaluate a snapshot of client rules against invoice data, approved time and evidence. Store inputs, rule versions and explained findings in an immutable run.
4. A reviewer resolves issues or supplies new evidence. Revalidation produces a new run. Export a packet referencing a successful eligible run and retain the exact manifest and audit event.

## Infrastructure and release plan

Start with one Node deployment, managed PostgreSQL and private object storage. Stage and production will use distinct projects, secrets and credentials. Introduce a background worker only when measured parsing or export duration exceeds request budgets. An external billing provider and LaTeX/PDF rendering remain deferred. Select the rendering approach against real client packet requirements.

CI should run frozen dependency installation, type-check, tests and a production build. Add migration replay, real-role two-tenant checks, Playwright and rollback checks when the relevant surfaces exist. Before a live pilot, verify backup restoration, scoped access logs, dependency advisories and storage retention. A liveness probe and a future dependency readiness probe serve separate deployment decisions.
