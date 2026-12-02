# Engineering guide

## Product and boundary

Agencies check invoices against each client's billing rules and supporting evidence before submission. Preserve original invoices and approved hours. Explain each discrepancy and distinguish warnings from blockers. Human correction, revalidation and export must leave a traceable history. The current implementation is the foundation described in README.md.

## Recover context and plan

Read this file, TODO.md, docs/ARCHITECTURE.md, docs/DECISIONS.md and prior reports before changing code. Inspect the working tree, branches, history, affected callers, tests and existing data first. Preserve user changes. Plan one approved vertical slice in docs/plans with its user story, UX, frontend, backend, storage, API, security, dependencies, edge cases, test cases and acceptance criteria. Explain inapplicable areas. Allocate the next sequential feature ID and a dedicated feature/NNN-description branch.

## Stack and layout

Next.js App Router, React and strict TypeScript share one Node deployable. src/app holds route adapters and future screens. Add feature code under src/modules/<feature> when needed. Keep parsing, comparisons and rule evaluation independent of HTTP and persistence. tests holds executable regression coverage. docs holds decisions, plans and actual implementation reports. Planned infrastructure is PostgreSQL, managed identity and private object storage. Add dependencies with a documented reason and a reviewed lockfile.

## Code and contracts

Use named domain types and explicit units. Validate external inputs at the boundary. Pass an authenticated tenant context to services and repositories. Keep rules deterministic and return stable issue codes alongside human explanations. Use integer minor currency units or exact decimals with a recorded currency and rounding rule. Use exact decimal hours or integer minutes at an explicitly agreed source precision. Preserve higher-precision originals. Avoid floating-point monetary arithmetic. Never silently adjust invoice totals or approved hours.

Use Route Handlers for HTTP and server-side services for shared operations. Validate content type, body size and shape. Prefer 400 for malformed data, 401 for absent identity, 403 for a forbidden action and 404 for inaccessible tenant resources. Return stable error codes with request IDs. Redact unexpected errors and write structured logs free of document contents, credentials and financial details.

## Database, identity and security

Version migrations in source. Use transactions for related writes, tenant-scoped unique constraints and composite foreign keys that bind children to parents in the same agency. Enforce row-level policies for reads and writes. Resolve the actor from a verified session and confirm active membership and role server-side. Keep elevated database and storage credentials out of browser code. Test the real restricted database role. Check origin/CSRF on cookie-authenticated writes. Enforce upload type, size, quotas and private access before offering uploads. Separate immutable source files from derived reports. Design retries around a scoped idempotency key.

## Verification and Git

Run applicable unit, API, database and browser tests, covering success, failure, retries and cross-agency access. Exercise forms, validation, navigation, empty/loading/error states and responsive layouts with Playwright when a screen ships. Capture representative screenshots using synthetic data. Document actual commands and results including skipped or blocked checks. Review secrets, logs, dependency advisories, authorization, injection, uploads and rate limits for each slice.

Update the tracker, architecture, decisions and report after verification. The report records files, workflows, schema and API changes, dependencies, review, tests, artifacts, limitations, branch, implementation commit and the next feature. Record the implementation hash in a follow-up documentation commit to avoid self-reference. Commit the reviewed slice using conventional commits. Push and merge require explicit authorization.

Preserve existing callers and stored data. Prefer additive schema and API changes, migration/backfill steps, old-data tests and a rollback path before removal. Keep historical validation results tied to the version of the rules used. Document a breaking change and its migration before modifying the contract. Await approval after initialization.
