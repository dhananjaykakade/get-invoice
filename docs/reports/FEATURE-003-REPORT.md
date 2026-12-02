# FEATURE-003 · Workspace UI

**Status** Completed for local development. **Branch** `feature/003-workspace-ui`. **Implementation commit** `649b5bf21c1c5c5e892e5d34d207619f2de9ba25`.

## Delivered workflow

The signed-in workspace opens to an invoice review queue. Reviewers can search by invoice number, client or description and filter by status. The primary action opens a labeled sample invoice. The detail sheet shows the expected and actual values alongside an explanation for each blocker, warning or passed check. On narrow screens, the table keeps invoice identifiers, amounts and status visible and moves billing period and secondary details into the sheet.

The command palette searches sample invoices and workspace pages. It responds to the search button or Ctrl/Command+K, arrow keys, Enter and Escape. Account displays the verified email and retains sign-out. Search and filter results update in place. Detail selection uses a shareable URL for a known sample, with no new server request when opening or closing it from the queue.

## Implementation and review

- `src/modules/workspace` contains the shell, palette, invoice queue, read-only fixture, invoice sheet, styles and shared server-side session requirement. `src/app/workspace` connects the queue and Account to that check and retains loading and error views. `src/app/globals.css` adds design tokens and visible focus for links. `tests/auth.browser.spec.mjs` exercises the authenticated workspace and continues to cover account identity and sign-out.
- `docs/DESIGN.md` records shared tokens, visual treatments and component reuse. Research was read and applied at the pattern level. No external package, component source, connector, CLI or MCP setup was added. [Research and decisions](../plans/FEATURE-003.md#design-and-research).
- The API, dependency lockfile and database schema have no changes. The queue displays five explicitly labeled synthetic invoices and uses integer cents for illustrative totals. The account email comes from the verified session. An unknown invoice parameter cannot retrieve a resource. Financial writes, uploads and tenant storage have no entry points in this slice.
- Security review verified that both workspace pages require identity, user-entered search stays in the browser, and invoice details resolve only against the known fixture. The liveness and auth contracts pass their production regression checks. The dependency audit reported zero known vulnerabilities. Database migrations and cross-agency checks apply when tenant persistence is introduced.

## Verification

| Command | Result |
| --- | --- |
| `pnpm typecheck` and `pnpm build` | Passed strict TypeScript and the Next.js production build. |
| `pnpm test` | Six unit and tracker tests passed. |
| `pnpm test:api` | One production HTTP integration passed. |
| `pnpm test:ui` | All eight Chromium cases passed across desktop and mobile. Verified live sign-in, redirects to sign-in, search, status filters, empty results and reset, modal focus and dismissal, expected and actual values, keyboard commands, touch, deep-link reload and sign-out. Checked page overflow at desktop, 390px and 320px widths. Mobile emulation uses reduced motion. |
| `pnpm audit` | Passed against the existing lockfile. |

The first screenshot review found that the mobile header left little room for the first invoice. The revised mobile layout uses a compact search control, tighter notice spacing and a single row of status filters at the 390px test width. The final screenshots were reviewed alongside the interaction checks.

- [Desktop queue](artifacts/feature-003/desktop-review-queue.png) · [Desktop review details](artifacts/feature-003/desktop-review-details.png) · [Desktop command palette](artifacts/feature-003/desktop-command-palette.png).
- [Mobile queue](artifacts/feature-003/mobile-review-queue.png) · [Mobile review details](artifacts/feature-003/mobile-review-details.png) · [Mobile command palette](artifacts/feature-003/mobile-command-palette.png).

## Remaining work

The examples are read-only. Tenant setup, membership, invoice imports, live validation, correction history and submission are tracked as later work. The next planned backend slice is agency management and tenant isolation under AGENCY-03 and DB-02. The branch is local.
