# FEATURE-018 · Freelancer downloads and country tax

**Completed for local development.** Branch `feature/018-freelancer-downloads-tax`. Implementation commit `6cbb2fcc629237c95bad976b17a4c3cc20a85fb1`.

## Workflow

- Sign in as a freelancer, complete the worksheet and select **Preview invoice**. Select **Prepare downloads** to get a watermark-free PDF, editable LaTeX or a ZIP containing the same source, the referenced images and XeLaTeX instructions. When an edit makes the preview stale, prepare the revised invoice from a fresh preview.
- Open **Calculate GST, VAT or sales tax** inside line items. Choose from 249 countries and territories, confirm an editable reference rate where available, or enter the applicable rate. Applying a rate updates the current lines. Individual tax percentages remain editable. The selected label and actual percentages appear consistently in the invoice, using the shared post-discount calculation.
- Standard reference presets cover the 27 EU member countries, the United Kingdom, Australia, New Zealand, Singapore, Switzerland, Japan, the United Arab Emirates and South Africa. India and Canada link to official schedules and require manual rates. The calculator uses tax-exclusive prices. It leaves registration, exemptions, place of supply and component splits to the user. [EU VAT rates](https://europa.eu/youreurope/business/finance-and-tax/vat/vat-rules-rates/indexamp_en.htm) · [UK VAT](https://www.gov.uk/vat-rates) · [India GST schedules](https://cbic-gst.gov.in/hindi/gst-goods-services-rates.html) · [Canada GST/HST](https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/charge-collect-which-rate.html)

## Storage and security

- The migration adds `freelancer_invoice_documents` with row-level read and insert policies and a distinct Clerk transaction identity. The existing Supabase-owned table and agency downloads retain their contracts. Publication persists the immutable snapshot and all three artifacts as one row. An account-scoped content key and a transaction lock prevent duplicate rows on retry.
- Publication checks the verified Clerk session and request origin, validates a bounded JSON body, limits requests per account, and keeps existing renderer and storage bounds. Downloads verify the owner at every request and send private, non-cacheable attachments. Logs omit document data. No dependencies or secrets were added.
- Render limits are local per process. Hosted quotas, Clerk account-deletion cleanup and document-history UI are outside this slice. The feature is additive and the previous app can run with the migration in place.

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (10 checks), `pnpm test:api` (1 check) and `pnpm audit` passed. Applied the migration and passed all 81 pgTAP assertions, including nine new assertions for Clerk ownership, RLS, immutability and browser-role denial.
- Seven Playwright cases passed with one mobile skip for a shared server case already exercised on desktop. The run verified the Google handoff, real authenticated freelancer rendering and downloads, and existing agency draft and artifact workflows. It checked a VAT total of USD 60.00 on a USD 300.00 subtotal in both PDF and TeX, preserved the logo in the ZIP, confirmed matching TeX bytes, and denied foreign and signed-out downloads. It also exercised invalid tax, retry, same-input replay and edits after generation.
- The local migration, pgTAP and initial browser suite used a temporary loopback forward to the existing Supabase containers while the normal Windows PostgreSQL port was failing. Restarting the project database restored the normal port. Both final freelancer checks passed with `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'new verified freelancer'` after removing the forward. That ignored config selects Chrome and supplies Clerk development credentials. The Google test verified the OAuth handoff with no live consent.
- [Desktop tax calculator](artifacts/feature-018/freelancer-tax-desktop.png) · [Mobile tax calculator](artifacts/feature-018/freelancer-tax-mobile.png) · [Desktop downloads](artifacts/feature-018/freelancer-downloads-desktop.png) · [Mobile downloads](artifacts/feature-018/freelancer-downloads-mobile.png)

The next proposed slice is `DEV-01`, the hosted OpenAPI contract. [Execution tracker](../../TODO.md)
