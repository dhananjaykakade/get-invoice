# FEATURE-012 · Shared invoice generation

Approved with the Get Invoice backlog. Branch `feature/012-shared-invoice-generation`. Tracker task `GEN-01`.

## User story and scope

An agency user can continue to preview, save, reopen and download the same drafts. The future freelancer editor and hosted API need one service that turns the same validated invoice and selected presentation into matching PDF and editable TeX. The server chooses draft or finished presentation. Finished invoices use the shared templates and carry no draft mark or watermark.

The existing designer retains its workflow and primary action. Preview still keeps the previous valid image during refresh, and errors keep the fields editable. This slice adds no screen, UI dependency, sign-up flow or public endpoint. The design review uses the existing designer on desktop and mobile. [Design guide](../../DESIGN.md)

## Backend, API and storage

- Use the existing strict invoice schema to parse a detached, immutable input. Share the calculated totals, chosen template and renderer revision between preview and generation. Generate the PDF from the exact TeX returned in the source download. ZIP packages carry the normalized PNGs used by the renderer and XeLaTeX instructions.
- Keep the Docker adapter responsible for isolated execution. The generation service accepts structured invoice data and keeps agency authorization, policy evaluation, version history and persistence in the agency adapter. The existing `/api/invoices/*` routes retain the same methods, status codes, fields and download types.
- Preserve the legacy draft TeX, layout revisions, hash inputs, tenant lock and stored bytes. The finished presentation has a separate renderer revision. No migrations, reprocessing, storage changes or new dependencies are needed. Roll back by redeploying the previous application version.
- Keep account and agency isolation, request and asset bounds, timeouts, and sanitized logging. Inputs never supply raw TeX or filenames. Secure hosted delivery, API key authentication, usage and `/v1/` idempotency are separate backlog items.

## Verification and acceptance

- Exercise finished output with the real worker. Check shared totals, exact TeX in the archive, normalized assets, renderer revisions and absence of draft markings in every layout. Verify validation and nested input immutability.
- Confirm existing saves reuse original draft versions and drafts preserve the same TeX in all five layouts. Cover private downloads, simultaneous requests, invalid uploads and render recovery using the existing API and Playwright cases. Check the existing designer on desktop and mobile and inspect screenshots.
- Run the unit, type, build, health, restricted-role database, Playwright and dependency checks. Record actual results and blockers in the implementation report.
