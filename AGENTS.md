# Engineering guide

## Product and boundary

Get Invoice launches the freelancer web app first. Complete approved web features and build user adoption before resuming the public hosted API work. The founder decides when adoption is sufficient to start the API phase. All invoice generation uses one shared engine that produces professional PDF and editable TeX from an immutable, validated invoice snapshot. The later developer API will be hosted HTTPS REST under `/v1/`. Keep free output watermark-free and base fair-use limits on measured rendering costs. Follow the [founder-locked architecture](docs/ARCHITECTURE.md) and [decision records](docs/DECISIONS.md). Implement each approved feature on its dedicated branch.

Preserve the existing agency workflow, callers and data. Agencies check invoices against each client's billing rules and supporting evidence before submission. Preserve original invoices and approved hours. Explain each discrepancy and distinguish warnings from blockers. Human correction, revalidation and export must leave a traceable history. See README.md for the implemented foundation and authentication workflow.

The invoice designer stores immutable drafts and artifacts. Keep manually entered hours and document availability explicitly unverified until an approved source can be linked. Use the structured invoice as the source of truth and render only generated LaTeX in the isolated worker. See [the database contract](docs/DATABASE.md) and [invoice API](docs/API.md).

## Recover context and plan

Use the installed Ponytail skill for coding work in this repository. For UI work, use Hallmark and UI/UX Pro Max as design guidance alongside the project's design system. These are Codex skills and do not ship with the application.

Read this file, TODO.md, docs/ARCHITECTURE.md, docs/DECISIONS.md and prior reports before changing code. Inspect the working tree, branches, history, affected callers, tests and existing data first. Preserve user changes. Plan one approved vertical slice in docs/plans with its user story, UX, frontend, backend, storage, API, security, dependencies, edge cases, test cases and acceptance criteria. Explain inapplicable areas. Allocate the next sequential feature ID and a dedicated feature/NNN-description branch.

## Stack and layout

Next.js App Router, React and strict TypeScript share one Node deployable. src/app holds route adapters and future screens. Add feature code under src/modules/<feature> when needed. Keep parsing, comparisons and rule evaluation independent of HTTP and persistence. tests holds executable regression coverage. docs holds decisions, plans and actual implementation reports. Planned infrastructure is PostgreSQL, managed identity and private object storage. Add dependencies with a documented reason and a reviewed lockfile.

## Code and contracts

Use named domain types and explicit units. Validate external inputs at the boundary. Pass an authenticated tenant context to services and repositories. Keep rules deterministic and return stable issue codes alongside human explanations. Use integer minor currency units or exact decimals with a recorded currency and rounding rule. Use exact decimal hours or integer minutes at an explicitly agreed source precision. Preserve higher-precision originals. Avoid floating-point monetary arithmetic. Never silently adjust invoice totals or approved hours.

Use Route Handlers for HTTP and server-side services for shared operations. Validate content type, body size and shape. Prefer 400 for malformed data, 401 for absent identity, 403 for a forbidden action and 404 for inaccessible tenant resources. Return stable error codes with request IDs. Redact unexpected errors and write structured logs free of document contents, credentials and financial details.

## Database, identity and security

Version migrations in source. Use transactions for related writes, tenant-scoped unique constraints and composite foreign keys that bind children to parents in the same tenant. Enforce row-level policies for reads and writes. Resolve the actor from a verified web session or, for the hosted API, a verified API key. Confirm active membership and role server-side for agency operations. Keep elevated database and storage credentials out of browser code. Test the real restricted database role. Check origin/CSRF on cookie-authenticated writes. Enforce upload type, size, quotas and private access before offering uploads. Separate immutable source files from derived reports. Design retries around a scoped idempotency key.

## Frontend design and interaction

Read the [root design guide](DESIGN.md) before changing a frontend screen. Use its installed reference for pattern research and the project design system for implementation.

Before a major screen, document the user workflow, primary action, researched patterns, reused components and significant decisions in its feature plan. Review existing tokens first. For external components, inspect implementation, compatibility, dependencies, accessibility, performance and licensing before adopting them. Check the actual integration instructions for this environment. Record what was configured and verified, with versions and dependencies where applicable. Use [the shared design system](docs/DESIGN.md).

Start with the freelancer, developer or agency reviewer’s workflow. Identify the decision the user needs to make, give each screen one clear primary action and lower the emphasis on secondary actions. Reuse established components and patterns. Align content for scanning and reading, with a consistent headline hierarchy and specific labels. Use persistent navigation and breadcrumbs when the route hierarchy warrants them. In a workspace with enough destinations or actions to justify it, provide a searchable command palette and show useful keyboard shortcuts where they apply.

Use a 4px spacing scale, consistent corner treatments, readable contrast and typography chosen for the interface. Prefer solid surfaces and restrained color. Use cards when they group useful information or actions, and use shadows, pills and icon containers sparingly. Use gradients and gradient text only with a clear design purpose. Keep decorative glow, neon, glass effects and glossy blobs out of product screens. Use conventional navigation icons and reserve uppercase labels for short secondary text. Use verified customer names, logos and testimonials. Display actual metrics and label illustrative data clearly.

Keep local interactions within the current view where practical. Use skeletons for initial loading and placeholders for remote images. Preserve usable read data while it revalidates when its freshness and access rules allow. Show meaningful pending, empty, success, warning and error states. Preserve entered values after validation failures. Use optimistic updates where a failed change can be reversed safely, and offer an accessible undo notification when it helps the user recover a reversible action. Confirm irreversible actions before execution.

Support keyboard navigation, visible focus, semantic HTML and accessible labels. Give controls generous hit areas and make dialogs, menus and sheets keyboard-operable and dismissible with predictable focus behavior. Respect mobile safe-area insets and small viewports. Keep transitions subtle, consistent and interruptible. Honor reduced-motion preferences.

Prioritize readable financial tables and use tabular numerals for amounts, hours and numerical metrics. Format values consistently with their units and currency. Show expected and actual values together with the discrepancy explanation. Identify blockers, warnings and successful validation in text so status is understandable without color. Prevent repeated submission while a financial operation is pending and enforce scoped backend idempotency for operations that must execute at most once.

Review the rendered interface in Playwright at desktop and mobile sizes before calling it complete. Exercise navigation, keyboard and touch interactions, applicable dialogs and forms, and loading, empty, error and success states. Inspect screenshots for hierarchy, primary-action clarity, necessary cards, meaningful labels, restrained styling and accurate data. Apply each pattern when it improves the workflow.

## Verification and Git

Run applicable unit, API, database and browser tests, covering success, failure, retries and cross-agency access. Exercise forms, validation, navigation, empty/loading/error states and responsive layouts with Playwright when a screen ships. Capture representative screenshots using synthetic data. Document actual commands and results including skipped or blocked checks. Review secrets, logs, dependency advisories, authorization, injection, uploads and rate limits for each slice.

Update the tracker, architecture, decisions and report after verification. The report records files, workflows, schema and API changes, dependencies, review, tests, artifacts, limitations, branch, implementation commit and the next feature. Record the implementation hash in a follow-up documentation commit to avoid self-reference. Commit the reviewed slice using conventional commits. Push the completed feature branch and its handoff to GitHub, then verify the remote branch tip before reporting completion. Merging into `master` requires explicit authorization.

Preserve existing callers and stored data. Prefer additive schema and API changes, migration/backfill steps, old-data tests and a rollback path before removal. Keep historical validation results tied to the version of the rules used. Document a breaking change and its migration before modifying the contract. Await approval after initialization.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
