# Get Invoice UI

Use [the project design system](docs/DESIGN.md) for colors, typography, spacing and Radix components. Start each screen with the user’s goal and the action that helps them reach it.

## Patterns to apply

- **First invoice.** Take the authenticated freelancer directly to invoice creation. Keep company and client details, line items, totals and preview easy to find. Offer branding options within the editor and keep the primary action focused on generating the invoice.
- **Review queues.** Keep search, status filters and the result count with the table. Align amounts by currency and use tabular figures. Use subtle row dividers so the invoice, client and status read as one record.
- **Discrepancies.** Put expected and actual values side by side, with units and one sentence explaining what happened. Use text labels for blockers, warnings and passed checks. Reserve strong color for the primary action and meaningful states.
- **Layout.** Use the existing paper, ink and teal palette. Give related controls a common edge and use spacing to show relationships. On narrow screens, keep the invoice identifier, total and status in view and put secondary fields in the detail sheet.
- **Visual review.** Check desktop and mobile Playwright screenshots. Verify readable type, clear focus and one obvious primary action. Inspect loading, empty and error states in addition to the populated screen.

## Installed reference

The [Airtable analysis](docs/design-references/airtable/DESIGN.md) from VoltAgent’s Awesome DESIGN.md collection is a reference for structured records, flat surfaces and restrained spacing. Adapt those patterns to the invoice workflow using the app’s own visual identity. The reference is pinned to [upstream revision `fcc7028`](https://github.com/VoltAgent/awesome-design-md/tree/fcc70284932276d085f01ef9f83edde90b1258cb/design-md/airtable) and includes its [MIT license](docs/design-references/airtable/LICENSE).
