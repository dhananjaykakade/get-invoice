# Internal invoice designer API

This page documents the existing agency workspace API. The planned hosted `/v1/` contract will have its own OpenAPI specification. [Architecture](ARCHITECTURE.md#target-architecture)

Routes live under `/api/invoices`. All requests require a verified Supabase session. POST requires an exact `Origin` match with `APP_ORIGIN` and `application/json`. Agency-scoped routes require `?agency=<uuid>` and active membership. Responses use `Cache-Control: private, no-store` and `X-Request-Id`. The API returns the saved private PDF, TeX or ZIP bytes to the authorized caller as a download.

The preview and generate routes call the shared generation service with the agency draft presentation. The routes continue to accept `{ invoice }`. The server selects the presentation and retains existing version and artifact semantics.

| Method and path | Request and result |
| --- | --- |
| `GET /agencies` | Array of `{ id, name, role }` for active memberships. |
| `POST /agencies` | `{ name }` returns `{ id }` with `201`. Bootstrap is one owner agency per account. Repeated creation returns the existing agency. |
| `GET /memberships` | Owner only. Returns members of the selected agency as `{ id, email, role, active }[]`. The email may be null. |
| `POST /memberships` | Owner only. `{ action: "grant", email }` grants access to an eligible confirmed account. `{ action: "set_access", memberId, active }` revokes or restores a billing membership. Returns `{ changed }` with `200`. |
| `GET /clients` | Active agency members can list the selected agency’s client records and their archive status. Each record has `id`, `revision`, `archived`, `name`, `address`, `email` and `taxId`. |
| `POST /clients` | Owner only. `{ action: "create", details }` returns the created record (`201`). `{ action: "update", id, revision, details }` and `{ action: "set_archived", id, revision, archived }` return the current record (`200`). `details` uses the four invoice client fields. |
| `GET /catalog` | `{ templates, rules, directoryRules, history }` for the selected agency. `rules` lists the latest revisions by legacy name key. `directoryRules` lists the latest `{ client_id, version, requirements }` by stable ID. |
| `POST /template` | Owner only. Send `{ action: "create", template }`, `{ action: "update", id, template }`, `{ action: "rename" | "duplicate", id, name }` or `{ action: "default" | "delete", id }`. `template` has `name`, `settings` and `company`. Returns `{ id }`. |
| `POST /rule` | Owner only. `{ clientId, expectedVersion, requirements: { poRequired, compareHours, documents } }` saves a directory policy revision. Use `expectedVersion: 0` for the first revision. `{ client, requirements }` continues to write name-based revisions. Both return `{ version }`. |
| `POST /preview` | `{ invoice }` returns `{ pages, images, findings, totals }`; `images` is a page-ordered array of base64 PNGs. It does not write a version. |
| `POST /generate` | `{ invoice }` returns `{ id, version, reused }`. A new snapshot returns `201`; the same normalized input for the same agency, policy revision and renderer revision returns `200` with `reused: true`. A blocker remains part of the saved draft and does not prevent its download. |
| `GET /version/:id` | With `?agency=<uuid>&format=pdf\|tex\|zip\|snapshot`, returns the corresponding stored artifact or JSON snapshot. The three attachment formats have fixed UUID filenames and explicit media types. |

The [strict invoice schema](../src/modules/invoices/domain.ts) is the input contract. An optional `clientId` selects the stable policy for a client in the selected agency. `client.name` is still the printable billing name. An omitted ID continues to use the trimmed lowercase billing name as the legacy client key. Foreign client IDs return `CLIENT_NOT_FOUND` (`404`). Linked drafts can be reopened and reviewed after a client is archived.

Money fields are nonnegative decimal strings with the currency’s precision. Quantity and approved hours support up to three decimal places. Taxes and discounts are percent strings with up to two places, from 0 through 100. Each line rounds gross, then discount, then tax after discount, using half-up rounding in minor units. Additional charges are included after line tax; amount paid reduces the balance only. Use recognized hours units (`h`, `hr`, `hrs`, `hour`, `hours`) for comparisons. Documents are named evidence declarations.

`settings.layout` accepts `ledger`, `letterhead`, `statement`, `compact` and `classic` for both drafts and saved templates.

New source ZIPs include Overleaf import and XeLaTeX steps in `README.txt`. The README explains how to keep the referenced logo, signature and stamp PNGs beside `invoice.tex`. Saved versions return their original ZIP bytes.

Membership POSTs accept at most 2,048 bytes and are limited to 20 requests per actor per minute per server process. Repeated grants for active billing members or repeated access-state changes return `changed: false`. `MEMBER_REVOKED` (`409`) directs owners to restore an inactive row. `ACCOUNT_NOT_FOUND` and `MEMBER_NOT_FOUND` return `404`; `OWNER_PROTECTED` and `OWNER_REQUIRED` return `403`. Inaccessible agencies return `404`. Already authorized work may finish after revocation. New agency requests require active membership.

Client POSTs accept at most 8,192 bytes and are limited to 20 requests per actor per minute per server process. Duplicate names, stale revisions and edits to archived clients return `409` with `NAME_OR_VERSION_EXISTS`, `CLIENT_CHANGED` and `CLIENT_ARCHIVED`, respectively. A foreign or unknown client returns `CLIENT_NOT_FOUND` (`404`). Sending the existing archive state returns the current record without adding an audit event.

Rule POSTs have the same body and per-actor rate bounds, tracked separately. Directory policy saves that match the current requirements reuse the revision. A stale change returns `RULE_CHANGED` (`409`), and editing an archived client’s rules returns `CLIENT_ARCHIVED` (`409`).

JSON errors use `{ error: { code, requestId, fields? } }`. Malformed inputs (`400`) may include field paths and messages. Missing session (`401`), forbidden origin or operation (`403`), inaccessible agency/entity (`404`), conflict or quota (`409`), oversized body (`413`), wrong media type (`415`), unsupported image or PDF layout (`422`), request rate (`429`) and temporary worker or database failure (`503`) have stable codes. Compile diagnostics and filesystem paths stay private.

The rendering body limit is 1,080,000 bytes. The app accepts up to 64 line items, 24 rendered pages and three 240 KB PNG or JPEG images. Template and rule body limits are 8,192 bytes. Per server process, previews are limited to 30 per actor per minute, saves to 10, and the renderer to two active jobs. These are local limits, not distributed quotas. The source ZIP includes all referenced images and build instructions. XeLaTeX, packages and fonts must be installed separately.

## Private finished invoice downloads

`GET /api/invoice-documents/:id?format=pdf|tex|zip` downloads a completed document owned by the verified web account. The UUID identifies the document. Each request verifies the session and checks account ownership. The adapter accepts no account override or bearer download grant. It returns the bytes directly with `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `Cross-Origin-Resource-Policy: same-origin`, and `Content-Disposition: attachment` with a UUID filename. The ZIP contains `invoice.tex`, the referenced PNGs and XeLaTeX instructions.

Missing sessions receive `401 AUTH_REQUIRED`. Unrecognized IDs and another account’s documents both receive `404 DOCUMENT_NOT_FOUND`. Invalid UUID syntax and unsupported or absent formats return `400 INVALID_DOCUMENT_ID` and `400 INVALID_DOWNLOAD_FORMAT` respectively. The established JSON error shape and request IDs apply. An internal publication service supplies the document ID to future generation adapters. `/api/invoices/version/:id` continues to serve the original agency history and downloads.

## Freelancer invoice preview

`POST /api/freelancer/preview` accepts `{ invoice }` and returns `{ pages, images }` using the finished presentation. Each image is a base64 PNG. This call is read-only and requires a verified Clerk session, `Origin` matching `APP_ORIGIN` and an `application/json` body of at most 1,080,000 bytes. Each account can request 12 renders per minute per server process. The shared worker applies its existing resource limits. Responses are private and use the standard request ID and error shape. The agency preview endpoint and its session requirements continue to apply to agency users.

`POST /api/freelancer/documents` accepts the same body, input bounds and session checks. It stores the finished artifact set and returns `{ id, reused }` with HTTP 200. The normalized snapshot and renderer revision form the per-account idempotency key. Retrying the same input returns the original document ID. Concurrent requests can render before the database replay check, but only one document is published. Publication has a separate limit of six requests per minute per account per server process. A full document store returns `409 DOCUMENT_QUOTA`.

`GET /api/freelancer/documents/:id?format=pdf|tex|zip` authenticates the Clerk owner and delivers an attachment directly. Signed-out requests return 401, and foreign and missing documents return the same 404. Responses are private and non-cacheable. The ZIP contains the same editable TeX and normalized image assets used to generate the PDF.

`PUT /api/freelancer/documents/:id/payment` requires the verified Clerk owner, the configured origin and a JSON body of up to 512 bytes. Supply `{ paid, expectedVersion }`. The response contains `{ paid, version, changed }`. Repeating the current state returns `changed: false`. A stale request that would change the state returns `409 PAYMENT_CHANGED`. Invoices published with a zero balance reject reopening with `409 INVOICE_HAS_NO_BALANCE`. Foreign and missing documents return `404 DOCUMENT_NOT_FOUND`.

`GET /api/freelancer/documents/:id/reminder` previews a reminder for an eligible owned invoice. `POST` on the same route checks the origin and accepts a JSON body of up to 512 bytes with `{ key }`, an attempt UUID. It returns `{ state }` as `sent`, `failed`, `pending` or `unconfirmed`. `sent` means the configured mail service accepted the message. Replaying the same key retrieves the outcome without sending again. New attempts are limited to one pending, accepted or unconfirmed reminder per invoice in 24 hours and 20 attempts per account per hour. Foreign and missing invoices share a 404 response.

The invoice schema accepts an optional controlled `taxLabel` and retains the existing `lines[].tax` percentage. The optional `lines[].taxTreatment` identifies the selected tax for a line. The shared calculation applies line taxes after the line discount. For `CGST + SGST` and `CGST + UTGST`, the rate is the combined percentage and each equal component is rounded separately to the currency's minor unit before summing.

`GET /api/freelancer/contacts` lists saved billing contacts for the verified Clerk account. `PUT /api/freelancer/contacts` accepts `{ id, kind, details }` and returns the saved contact after validating the matching company or client schema. The body must be JSON, at most 8,192 bytes, and have an origin matching `APP_ORIGIN`. The caller retains the UUID when retrying or updating a client. The service allows one company profile and up to 200 clients per account. Contact responses are private and non-cacheable.
