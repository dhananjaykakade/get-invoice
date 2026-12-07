# FEATURE-019 · Saved billing contacts and line-item taxes

**Completed for local development.** Branch `feature/019-freelancer-contacts-line-taxes`. Implementation commit `b91751cd8cd5f09f3e21c1b0b0e40a91a651a9a8`.

## Workflow

- **Company and client** saves one reusable company profile and up to 200 client profiles per freelancer. Use the saved company or select a client to copy the details into a new invoice. Editing the invoice leaves the profile alone until the user selects its update action.
- Each line has a searchable tax selector. A selected country makes its reference rates available. Users can choose no tax, use a reference or enter a custom rate. The India menu includes IGST and the CGST plus SGST or UTGST treatments. The invoice still supports the existing country-wide bulk action. Reference rates do not determine the place of supply or product classification. [GST Council reference rates](https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau_0.pdf#page=1) · [CBIC GST treatment](https://cbic-gst.gov.in/aces/Documents/faq-on-gst.pdf#page=64) · [UK VAT rates](https://www.gov.uk/vat-rates)
- The shared engine applies tax to each discounted line using integer minor units. Split GST rates are combined percentages in the line selector. Each component is calculated at half the entered rate and rounded before summation. The finished PDF and TeX show the selected line labels and component totals. Earlier invoices remain intact.

## Contracts and security

- An additive PostgreSQL migration creates the private `freelancer_contacts` table. The contact API authenticates the Clerk account, scopes all reads and writes to it, verifies the write origin and validates the bounded payload. A stable contact UUID makes a retried PUT idempotent. A per-account lock serializes quota checks and writes. Browser roles have no direct access. The API returns private, non-cacheable responses and redacts unexpected errors.
- The invoice schema adds optional per-line `taxTreatment`. Finished rendering uses a new revision for invoices with that field. The agency editor continues using its original tax input. Saved contact details are copied into each invoice snapshot. No new dependencies, uploads, third-party integrations or credentials.
- Tax rates are references for tax-exclusive amounts. The invoice does not determine whether a rate applies or file tax returns. Contact management covers save, reuse and update within the worksheet.

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (11 checks), `pnpm test:api` (1 check) and `pnpm audit` passed. The local migration was applied and all 89 pgTAP assertions passed, including owner read/update, foreign access and browser-role denial.
- Playwright verified on desktop and mobile that company and client details persist after reloading, get copied into the invoice, and remain private across Clerk accounts. It exercised search, preset and custom rates, tested IGST and split GST totals, and confirmed matching PDF, TeX and ZIP output. The two existing agency draft and download checks also passed.
- The local run used `pnpm test:ui --config test-results/feature-014-local.config.mjs --grep 'new verified freelancer|the editor renders, validates and downloads an agency draft'` with development Clerk credentials, local Supabase and the Docker renderer. The freelancer cases were rerun after the dropdown viewport adjustment.
- [Desktop contacts](artifacts/feature-019/freelancer-contacts-desktop.png) · [Mobile contacts](artifacts/feature-019/freelancer-contacts-mobile.png) · [Desktop tax dropdown](artifacts/feature-019/freelancer-line-tax-desktop.png) · [Mobile tax dropdown](artifacts/feature-019/freelancer-line-tax-mobile.png)

The founder subsequently moved the hosted OpenAPI contract behind the web launch and user adoption. Continue with approved freelancer web features and the web release checks. [Execution tracker](../../TODO.md)
