# FEATURE-013 · Secure invoice downloads

Approved slice `GEN-02` on `feature/013-secure-invoice-downloads`.

## Workflow and scope

An authenticated account can download its finished invoice as PDF, editable TeX or a source ZIP with the images used by the renderer. The account receives a document ID only after the complete artifact set is stored. The ID identifies the document. Every retrieval requires authorization. Future editor and hosted API adapters can use the same account-scoped service after resolving the caller’s account.

The existing Invoice Designer history and its download links remain available. This slice changes no screens or interaction patterns. Use the browser to check actual attachments and the existing agency flow at desktop and mobile widths. Signup, public API key authentication and the hosted `/v1/` contract are later slices.

## Storage and API

- Add a private PostgreSQL table for finished documents using the same restricted application role as agency drafts. Store immutable snapshot, revision and bounded PDF, TeX and ZIP bytes together. Only the verified account can read or insert its rows. The app cannot update or delete them.
- Publish through a server-only service using the shared generator. Treat identical validated input and renderer revision within the same account as a replay. Recheck for a stored result under an account lock and enforce local storage bounds before inserting. Store the complete set atomically.
- Serve `GET /api/invoice-documents/:id?format=pdf|tex|zip` through the verified web session. Use fixed attachment names and media types, no-store responses and stable errors. Return the same 404 for foreign and missing IDs. The response never contains a storage location or bearer download grant.
- Keep legacy URLs, authenticated agency membership checks, source packages and saved bytes intact. No agency data backfill. An app rollback leaves the additive table in place. Hosted storage sizing and deployment remain tracked separately.

## Verification and acceptance

- Verify two accounts and an anonymous client against the live download endpoint. Test repeated authorized retrieval, foreign and unknown IDs, unsupported formats, cache and attachment headers, exact TeX in the ZIP and the included PNG. A logged-out browser using the same URL must receive 401.
- Use the real restricted database role to verify account isolation, denied ownership spoofing and immutability. Exercise a failed render and equivalent concurrent publishes. Run the existing agency tests to verify its downloads and revoked-member behavior. Run type checks, build, API, database, browser and dependency checks.
