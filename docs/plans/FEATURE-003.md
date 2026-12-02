# FEATURE-003 · Workspace UI

The user approved a UI-first slice. Start from the clean authentication branch at `64ee644` on `feature/003-workspace-ui`. The existing workspace verifies the Supabase session, shows the account email and offers sign-out. Tenant, invoice and payment data do not exist in the app yet.

## User story and workflow

A signed-in billing reviewer can explore an invoice review queue, find a record, identify what blocks submission and compare the expected and actual values. The primary action opens the first sample review. The table supports text search and status filters, with an explicit reset when the result set is empty. A detail sheet presents the reason for each check, including successful checks. A command palette opens with a visible button or Ctrl/Command+K and searches pages and sample invoices. The existing verified account and sign-out flow are accessible from Account.

## Design and research

Use the existing Aptos stack, navy, blue, input treatment and action styles. Centralize shared tokens and document the patterns. Choose a shallow navigation hierarchy, one table surface and regular type and separators. Use one compact sample indicator and label every sample status in text. Keep statuses and invoice identifiers visible on narrow screens by putting secondary table metadata in the sheet. Use tabular numerals, named currency and exact integer cents for the illustrative totals.

- Use the public getdesign.md analysis as a reference for token consistency and subtle table dividers. Its web, CLI and MCP options were evaluated. Public reading was sufficient and requires no configuration. [Airtable design analysis](https://getdesign.md/airtable/design-md) · [MCP setup](https://getdesign.md/mcp).
- Use Interfaces for typography, spacing and visual-detail review. Use Notion and Primer for familiar quick search and table behavior. [Interfaces](https://interfaces.dev/) · [Notion search](https://www.notion.com/help/search) · [Primer DataTable](https://primer.style/product/components/data-table/).
- React Bits offers copied source or installation through its registry using the shadcn CLI, with dependencies on a per-component basis. Native dialog and CSS cover the interactions here. No external component source, version or integration is adopted. [React Bits setup](https://reactbits.dev/get-started/installation) · [WAI modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/).

## Contracts and verification

- Preserve signed-in checks on each workspace page and the existing sign-out route. Only a synthetic fixture is passed to the queue. Search, filtering and opening details use client state. The Account route reads the verified session email on the server.
- No new API, storage, dependencies or deployment. Review, upload, submission, membership and other tenant writes need their own backend slices. Financial idempotency, destructive confirmations, undo, stale tenant reads and remote image placeholders have no applicable operation here.
- Playwright covers real authenticated entry, narrow and wide layouts, lost search results and reset, status filtering, review detail, keyboard selection and dismissal, focus return, account navigation and sign-out. Re-run type checks, build, liveness and Auth regressions. Check recorded dependency advisories even though the lockfile remains unchanged.
- Acceptance requires readable expected and actual values, text labels for all statuses, no page overflow, no fabricated tenant data, keyboard and touch access, and reviewed Playwright screenshots. Record verification, artifacts and implementation commit in the feature report. Agency membership and tenant management remain with AGENCY-03.
