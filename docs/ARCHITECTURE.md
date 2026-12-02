# Architecture

## Implemented foundation

One Next.js App Router application uses strict TypeScript and the Node runtime. GET /api/health returns HTTP 200, JSON {"status":"ok"} and Cache-Control: no-store. A successful request shows that the process can serve HTTP. Unsupported writes receive 405. This public route accepts no billing inputs and requires no secrets. There are currently no application screens, integrations or database migrations.

## Planned application boundary

Use Server Components for agency views and Client Components only for interactions such as file selection and review. Route Handlers verify identity, authorize the agency and action, validate input and invoke a feature service. Keep repository access in server-only modules. A shared error adapter will map domain errors to stable JSON codes with a request ID. Use structured logs at request boundaries. Keep errors actionable without logging invoice or timesheet contents.

## Identity and data model

Use managed Supabase Auth with server-verified sessions and PostgreSQL. Memberships associate a user with an agency and role. An owner manages settings and membership. A billing member prepares and reviews submissions. Document a permission matrix before implementing role-dependent actions. A selected agency ID from the client requires a membership check. Database RLS provides an independent boundary. Use user-scoped connections for request traffic. Test RLS under the actual application identity, not a database owner.

Planned entities are agencies, memberships, clients, versioned billing requirements, invoices and lines, source documents, approved time entries, validation runs and issues, submission packets and audit events. Scope tenant-owned records by agency_id. Carry agency_id into compound references to prevent cross-tenant joins on write. Store amounts with currency and exact precision. Record timesheet precision and approval provenance. Unknown approval or ambiguous project mappings create issues for review.

## Planned workflow

1. Import the original invoice and source documents into tenant-private storage. Record a checksum, media type and uploader. Authorize object reads server-side before issuing short-lived links.
2. Parse validated input into separate normalized records. An idempotent transaction binds each import to its source and agency. Expose partial failures for retry and reconcile abandoned uploads.
3. Evaluate a snapshot of client rules against invoice data, approved time and evidence. Store inputs, rule versions and explained findings in an immutable run.
4. A reviewer resolves issues or supplies new evidence. Revalidation produces a new run. Export a packet referencing a successful eligible run and retain the exact manifest and audit event.

## Infrastructure and release plan

Start with one Node deployment, managed PostgreSQL and private object storage. Stage and production will use distinct projects, secrets and credentials. Introduce a background worker only when measured parsing or export duration exceeds request budgets. An external billing provider and LaTeX/PDF rendering remain deferred. Select the rendering approach against real client packet requirements.

CI should run frozen dependency installation, type-check, tests and a production build. Add migration replay, real-role two-tenant checks, Playwright and rollback checks when the relevant surfaces exist. Before a live pilot, verify backup restoration, scoped access logs, dependency advisories and storage retention. A liveness probe and a future dependency readiness probe serve separate deployment decisions.
