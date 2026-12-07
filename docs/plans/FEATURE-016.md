# FEATURE-016 · Freelancer form polish

## Workflow

A signed-in freelancer enters billing details, adds line items, and reviews the invoice preview. Keep **Preview invoice** as the primary action. Separate the editing surface from the document preview and balance. Let freelancers move directly to the required sections on desktop and mobile. Keep optional branding and payment fields in their existing collapsible groups.

## Design and dependencies

Use the designed restraint and aligned field groups in the installed design references. Hallmark informs the use of a single worksheet and paper preview. UI/UX Pro Max informs focus, touch targets and preservation of entered values. Reuse the project’s typography, paper and teal tokens. Integrate Astryx inputs and the preview button within the freelancer editor. Retain the existing invoice field groups and calculations. Native date and file pickers continue to handle their respective formats.

## Contract and verification

This slice changes the form presentation. Existing Clerk authorization, immutable invoice data and preview endpoint keep their current contracts. It adds no storage, migrations, invoice writes or upload rules. Verify field labels, focus and section navigation, error recovery, totals, preview behavior and responsive layout in Playwright. Verify agency fields still use their existing components. Review the rendered UI and dependency lockfile.
