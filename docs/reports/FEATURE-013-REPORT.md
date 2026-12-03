# FEATURE-013 · Secure invoice downloads

**Completed for local development.** Branch `feature/013-secure-invoice-downloads`. Implementation commit `535cd47156577b130d76a858c58fd06958136957`.

## Workflow and contracts

- `GET /api/invoice-documents/:id?format=pdf|tex|zip` serves finished artifacts to the verified owning account. The UUID is a document identifier. Every request verifies the session and checks ownership. Cross-account and missing documents return the same `404`. Signed-out callers receive `401`. Responses specify the attachment type and filename, prevent caching and carry a request ID. They contain no redirect, storage path or bearer grant.
- `documents.ts` publishes the snapshot, PDF, editable TeX and source ZIP together after successful rendering. Equivalent saves within the same account reuse the existing UUID. A transaction lock serializes the final replay and quota checks. The ZIP includes the same TeX and normalized images that the worker used.
- `20261203000400_private_invoice_documents.sql` adds a separate account-owned table with row-level select and insert policies. The app role cannot update or delete it. The migration does not rewrite, backfill or modify agency invoice rows. Legacy routes reuse attachment formatting and retain their URLs, authorization, filenames and stored bytes. No new dependencies or screens were introduced. A previous app release can run with the additive migration in place.

## Verification

- Applied the migration to local Supabase and verified it alongside the existing migrations. `pnpm test:db` passed 72 assertions, including foreign-account visibility and writes, immutability and denial of direct browser-role access. `pnpm test` passed 10 checks. Type checking, production build and production HTTP health checks passed. `pnpm audit` reported no known vulnerabilities.
- Playwright passed 21 checks with three mobile skips for server cases run once on desktop. Desktop and mobile used real Chrome downloads and the local renderer. The cases verified owner access to PDF, TeX and ZIP, no access across accounts or after logout, matching missing and foreign errors, rejection of unsupported formats, secure response headers and byte preservation. ZIP checks verified the referenced logo and exact editable TeX. Concurrent publication returned one ID, and an invalid image left no downloadable row. The suite ran via `pnpm test:ui --config test-results/feature-013-local.config.mjs`, with a local override for installed Chrome and Docker Desktop’s Linux context.
- Existing designer regression tests reopened a synthetic agency draft and compared its stored PDF, TeX and ZIP byte-for-byte. The desktop and mobile designer cases still exercised preview, save and real downloads. The regression screenshots and synthetic finished PDF downloads are available in the local Playwright output under `test-results/feature-013-local`.

## Security and next slice

The server resolves the account from verified identity and applies account filters in the repository and database. Bounded artifact sizes and an account storage quota constrain the private database. Authorization failures disclose no stored invoice data. The endpoint logs only a stable event and request ID on unexpected failure. The shared renderer retains its existing input and execution limits. Hosted API authentication, distributed usage limits and deployment remain on the tracker.

The next proposed slice is freelancer registration and direct editor access (`AUTH-05`). [Execution tracker](../../TODO.md)
