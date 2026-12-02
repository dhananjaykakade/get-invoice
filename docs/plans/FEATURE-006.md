# FEATURE-006 · LaTeX invoice designer

Approved in the customizable invoice generator brief. Base `0586f96`, branch `feature/006-latex-invoice-designer`. The existing app has verified Supabase sessions, Radix components and a read-only review queue with synthetic invoices. There are no production agency, client, invoice, rules, or timesheet tables to reuse.

## Reviewer workflow

An authorized agency member fills out invoice and branding details, sees a compiled preview, compares compliance findings, and saves an immutable draft version for download. Put the editor on the left and document preview on the right. Keep status and review messaging close to the download action. On phones stack the panes and retain page and zoom controls. Reuse the workspace navigation, the existing typography and tokens, Radix controls, and the expected/actual comparison pattern from the review sheet. Keep validation errors next to the form experience and leave entered values intact. Use two controlled layouts with fonts and color settings, and support saved agency templates, duplicate, rename, delete and default selection.

## Services and persistence

Add the minimum agency ownership and active membership model needed to protect this feature. Reuse verified Supabase sessions and pass the verified user ID into a restricted PostgreSQL role in a transaction, with server-side membership checks and row policies. Store exact financial input, computed totals and findings in immutable version rows. Store bounded private PDF and complete source artifacts with each version so writes and history stay atomic. Keep template edits and deletes separate from old versions. A deterministic agency-scoped content hash and a transaction lock prevent concurrent duplicate generations. Keep version creation and audit recording atomic. Store versioned client PO, hours and document requirements scoped to an agency. A manually marked or missing evidence item may still need verification. Generated documents are drafts and do not claim submission approval.

## Rendering, boundaries and security

Validate structured JSON and clamp size, line count, asset size, precision, color, currency, font and layout at the HTTP boundary. Use exact scaled integers and documented rounding. Escaped text is the only user content inside generated TeX. Normalize PNG/JPEG assets in the isolated renderer under fixed filenames. Compile XeLaTeX with shell escape disabled inside a disposable container with no mounts, network or capabilities, a read-only root, bounded temporary storage, CPU, memory, pids and timeout. Use Poppler to validate page count, inspect output and rasterize preview pages. Deliver `.pdf`, `.tex` and a `.zip` containing referenced assets and build instructions. The ZIP still requires XeLaTeX and listed fonts/packages.

Use authenticated JSON endpoints for workspace data, template mutations, client rule settings, current preview and version generation. Use an authenticated immutable version download route. Reject malformed bodies, unrecognized origins and unknown tenant IDs. Bound compilation cost with input, concurrency and rate limits. Render diagnostics are private and logs contain stable codes and request IDs. No hosted integration or live invoice submission is part of this feature.

## Acceptance

Verify fixed-decimal calculations, validation, version immutability, scoped reads and writes using the real restricted role, same-origin writes, replay, uploads, normalized exported assets, escaping, Unicode and line wrapping, multipage PDF output and source downloads. Open generated PDFs and inspect rasterized pages. Exercise the editor, invalid inputs, navigation, and responsive layouts in Playwright. Record the actual commands, artifacts, database/API contracts, known limits and verified implementation commit.
