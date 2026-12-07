# FEATURE-018 · Freelancer downloads and country tax

A signed-in freelancer previews a validated invoice, generates its documents, and downloads PDF, editable TeX, or a source ZIP with images and Overleaf instructions. Show the download action beside the preview, use the existing worksheet controls, and invalidate download links in the editor when the user changes the invoice. Previously issued links remain private to their owner.

Use the shared finished renderer and attachment service with a separate, immutable Clerk-owned table and a separate database session setting. Authenticate against Clerk for publication and access. Verify origin for writes, bound input and renderer usage, and use the normalized invoice hash and renderer revision for replay within the same account. The DB role safeguards cross-account access. Preserve the agency adapter and all agency documents.

Offer a country selector and official references for supported tax schedules. Use verified, editable reference rates when available, explicit manual rates elsewhere, and the same line-level arithmetic as the preview and downloads. Country does not infer whether to charge tax, and the user explicitly applies a rate. Store the selected tax label and actual line rates with the invoice. Reuse Astryx, native selects, Radix callouts and the project design system. No additional dependencies.

Check invalid origins and inputs, replay, owner and foreign downloads, private headers, stale edits, rendered tax totals, editable source and ZIP assets. Run restricted-role database checks and review desktop and mobile screenshots.
