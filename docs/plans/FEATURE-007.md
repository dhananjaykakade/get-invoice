# FEATURE-007 · Invoice layouts

Approved in the request to add more invoice designs before the next workflow. Base `90b0ea1`, branch `feature/007-invoice-layouts`.

## Workflow and design

An agency member chooses a layout in Invoice details, checks the compiled preview, and saves the draft. Reuse the editor’s labeled select, workspace tokens, and existing save action. Keep the preview as the visual comparison. Use the installed design reference for flat surfaces, aligned fields and restrained table rules. The three new designs serve distinct needs. Statement emphasizes payment, Compact leaves more space for line items, and Classic gives the document a centered title and paired addresses. Agency owners can reuse the named layouts through the existing saved-template workflow.

## Rendering and storage

Extend the allowlist of layout identifiers and generate only server-controlled LaTeX. Share line items, totals, payment details, page numbering and input escaping. Keep Ledger and Letterhead on the same rendering revision so unchanged invoices still reuse their stored versions. Each new layout gets the new rendering revision and is stored with the draft and any saved template. The existing JSON settings accommodate the change without a migration. No dependencies, routes, authorization rules or upload limits change.

## Acceptance

Verify that every new layout renders, exports and reopens with the correct layout, amounts and draft marker on desktop and mobile. Check long names, multipage tables, preview retry, saved-template reuse, repeat saves and prior-version downloads. Inspect Playwright screenshots and page rasters from actual PDF exports. Keep the next workflow outside this slice.
