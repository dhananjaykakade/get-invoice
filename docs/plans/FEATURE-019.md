# FEATURE-019 · Saved billing contacts and line-item taxes

A freelancer can save one reusable company profile and multiple clients from the worksheet, then copy either into a new invoice. Keep the current invoice editable and keep saving contact changes explicit. Reuse the existing worksheet and Radix controls. The two references inform contact selection and searchable tax menus within the product design.

Store contacts in a Clerk-owned table with stable IDs, row-level policies and a per-account quota. List and write through a private authenticated route. Validate the existing party schemas, check write origin, and scope retries by the stable contact ID. Draft and published invoices copy the details into their own snapshot.

Place the tax selector on each freelancer line. Keep the country picker and bulk action. Supply country-specific references and manual rates. Model Indian integrated GST and split central/state or union-territory GST explicitly. Use the same post-discount minor-unit engine for screen totals and finished artifacts. Preserve agency fields, legacy inputs and prior downloads. Add no dependencies.

Verify persistent contacts and updates, foreign-user denial, rate selection and custom rates, split rounding, finished PDF and TeX parity, and desktop/mobile Playwright screenshots.
