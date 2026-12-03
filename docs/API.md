# Invoice designer API

Routes live under `/api/invoices`. All requests require a verified Supabase session. POST requires an exact `Origin` match with `APP_ORIGIN` and `application/json`. Agency-scoped routes require `?agency=<uuid>` and active membership. Responses use `Cache-Control: private, no-store` and `X-Request-Id`. The API returns the saved private PDF, TeX or ZIP bytes to the authorized caller as a download.

| Method and path | Request and result |
| --- | --- |
| `GET /agencies` | Array of `{ id, name, role }` for active memberships. |
| `POST /agencies` | `{ name }` returns `{ id }` with `201`. Bootstrap is one owner agency per account. Repeated creation returns the existing agency. |
| `GET /catalog` | `{ templates, rules, history }` for the selected agency. Rules include the latest revision per client; history lists saved draft versions. |
| `POST /template` | Owner only. Send `{ action: "create", template }`, `{ action: "update", id, template }`, `{ action: "rename" | "duplicate", id, name }` or `{ action: "default" | "delete", id }`. `template` has `name`, `settings` and `company`. Returns `{ id }`. |
| `POST /rule` | Owner only. `{ client, requirements: { poRequired, compareHours, documents } }` appends a policy version. Returns `{ version }`. |
| `POST /preview` | `{ invoice }` returns `{ pages, images, findings, totals }`; `images` is a page-ordered array of base64 PNGs. It does not write a version. |
| `POST /generate` | `{ invoice }` returns `{ id, version, reused }`. A new snapshot returns `201`; the same normalized input for the same agency, policy revision and renderer revision returns `200` with `reused: true`. A blocker remains part of the saved draft and does not prevent its download. |
| `GET /version/:id` | With `?agency=<uuid>&format=pdf\|tex\|zip\|snapshot`, returns the corresponding stored artifact or JSON snapshot. The three attachment formats have fixed UUID filenames and explicit media types. |

The [strict invoice schema](../src/modules/invoices/domain.ts) is the input contract. Money fields are nonnegative decimal strings with the currency’s precision. Quantity and approved hours support up to three decimal places. Taxes and discounts are percent strings with up to two places, from 0 through 100. Each line rounds gross, then discount, then tax after discount, using half-up rounding in minor units. Additional charges are included after line tax; amount paid reduces the balance only. Use recognized hours units (`h`, `hr`, `hrs`, `hour`, `hours`) for comparisons. Documents are named evidence declarations. The current client key is the trimmed lowercase company name.

`settings.layout` accepts `ledger`, `letterhead`, `statement`, `compact` and `classic` for both drafts and saved templates.

New source ZIPs include Overleaf import and XeLaTeX steps in `README.txt`. The README explains how to keep the referenced logo, signature and stamp PNGs beside `invoice.tex`. Saved versions return their original ZIP bytes.

JSON errors use `{ error: { code, requestId, fields? } }`. Malformed inputs (`400`) may include field paths and messages. Missing session (`401`), forbidden origin or operation (`403`), inaccessible agency/entity (`404`), conflict or quota (`409`), oversized body (`413`), wrong media type (`415`), unsupported image or PDF layout (`422`), request rate (`429`) and temporary worker or database failure (`503`) have stable codes. Compile diagnostics and filesystem paths stay private.

The rendering body limit is 1,080,000 bytes. The app accepts up to 64 line items, 24 rendered pages and three 240 KB PNG or JPEG images. Template and rule body limits are 8,192 bytes. Per server process, previews are limited to 30 per actor per minute, saves to 10, and the renderer to two active jobs. These are local limits, not distributed quotas. The source ZIP includes all referenced images and build instructions. XeLaTeX, packages and fonts must be installed separately.
