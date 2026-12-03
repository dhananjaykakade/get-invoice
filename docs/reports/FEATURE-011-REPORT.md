# FEATURE-011 · Billing rules by client ID

Status **Completed for local development**. Branch `feature/011-client-billing-rules`. Implementation commit `d50f14158356063775ed3d5954afad760dbbacf5`.

## Workflow

In Invoice Designer, **Copy saved client** sets the directory client for the draft. **Client rules and evidence** identifies the directory client and rule revision, independent of the printed recipient. Owners still manage the existing purchase order, approved-hours and supporting-document checks. When no directory policy exists, owners can populate the form from a name-based rule, review the values and save. A stale save keeps the owner’s edits and offers to load the latest rules. Billing members can apply policies and enter evidence.

## Data and compatibility

- `20261203000300_directory_client_rules.sql` adds an append-only directory policy table and nullable references on invoice versions. It copies exact normalized name matches within the same agency and preserves the revision numbers and timestamps. Original rule and invoice rows, PDFs, TeX and ZIPs stay intact. Manual drafts with no directory ID still use the legacy key.
- The invoice input validator accepts optional `clientId`. The rule endpoint supports a directory ID and expected revision alongside the existing name-based contract. Tenant restriction applies in both the repository and PostgreSQL. Rules that match the current revision reuse it. Archived clients retain read and review access to their policies, and owners must restore the client before making rule changes.
- The renderer and package dependencies stayed the same. An application rollback can leave the additive migration in place and serve existing downloads. Editing linked snapshots requires FEATURE-011 or later.

## Verification

- A rolled-back dry run with two agencies copied two matching revisions and preserved all four legacy rows, including an unmatched name and a foreign agency’s matching name. The migration then applied to local Supabase. Before migration the local data contained one legacy rule, no directory clients and one saved invoice version.
- `pnpm test` passed 10 checks, `pnpm typecheck` passed and `pnpm test:db` passed 61 assertions. The new SQL tests cover active owner writes, restricted billing reads, append-only policies, and original and directory invoice foreign keys. `pnpm build` and `pnpm test:api` passed, and `pnpm audit` reported no known advisories.
- `pnpm test:ui` passed 17 tests. The shared invoice artifact case ran on desktop only. `pnpm test:ui --config test-results/feature-011-local.config.mjs --grep 'directory billing rules survive'` also passed in both viewports against the running development app at `http://localhost:3000`. The flow exercised copying a legacy policy, a client rename, stale edits, revision replay, archived policy evaluation, access restrictions, and preservation of the original invoice snapshot and PDF.

[Desktop rules](artifacts/feature-011/client-rules-desktop.png) · [Mobile rules](artifacts/feature-011/client-rules-mobile.png)

## Next slice

The report originally proposed invoice import. The Get Invoice MVP backlog defers original-file import and proposes shared generation as the next slice, pending founder approval. Existing submission and evidence requirements have the same scope as before this change. [Execution tracker](../../TODO.md)
