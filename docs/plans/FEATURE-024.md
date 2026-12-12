# FEATURE-024 · Freelancer web launch checks

## Outcome

A first-time freelancer can sign in, create an invoice, reuse saved billing details, download the original files, update payment status and send an on-demand reminder. A release operator can use the smoke checklist and attached evidence to decide when staging is ready.

## Local verification

- Build the locked checkout and run type, unit, production HTTP and restricted-role database checks. Audit resolved dependencies.
- Use the existing desktop and mobile Playwright suites against the production Next build with development Clerk accounts, local Supabase, the isolated renderer and Mailpit. Verify the Google handoff, editor validation and recovery, contact reuse, tax calculation, private PDF and LaTeX packages, history, payment status and reminder delivery. Inspect synthetic screenshots against the design system.
- Run the public checks with agency sign-in closed. Test both the sign-in screen and direct code endpoints. Run legacy agency regressions separately with explicit opt-in.
- Preserve the current workflows and components. Use the existing palette to correct low contrast in the freelancer recovery state found during visual review. The slice adds release verification coverage and a handoff with no schema migration, API contract change or new runtime dependency.

## Staging acceptance

Record the staging HTTPS origin and deployed Git SHA. Use separated Clerk, database and mail configuration, set `APP_ORIGIN` to the exact URL and keep agency sign-in closed. Use two controlled freelancer accounts and a controlled mail recipient. Capture only synthetic data.

| Check | Evidence to record |
| --- | --- |
| Startup and access | Process health returns 200. Google consent completes and opens the editor. On sign-out, direct editor and history links require authentication. Agency email-code operations return the closed response. |
| First invoice | Save and reuse company and client details with a second invoice. Preview a valid logo and one taxable line. Confirm exact tax and balance in both the rendered PDF and editable source. Reopen the original files from history and verify the bytes match. Check desktop and mobile. |
| Isolation and failures | A second account sees only its own contacts and history and receives 404 for the first account's artifact. Check origin and upload validation, renderer bounds and redacted error logs from a rejected request. |
| Payments and mail | Confirm a reminder reaches the controlled inbox from the configured sender. Replay the same request and verify one message. Mark the invoice paid and confirm another reminder is unavailable. |
| Monitoring | Confirm a controlled failing dependency check reaches the release owner. Record the timestamp, request ID and alert destination without including invoice content. The health endpoint establishes process liveness. The workflow checks exercise its dependencies. |
| Restore | Restore a backup into an isolated database using the provider's restore workflow. Reconnect staging test infrastructure only. Verify the known invoice's PDF and source checksums, saved contacts, payment status and account isolation. Record elapsed recovery time. |
| Rollback | Rehearse redeploying the previous compatible application artifact in staging. Record both revisions, verify the smoke invoice and permissions, then redeploy the candidate and repeat. Preserve forward-compatible migrations and use the restore exercise for data recovery. |

Link the CI evidence from `INF-02` and release security review from `SEC-04`. Record the outcome and evidence for each row before closing `DEP-02`.
