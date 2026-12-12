# Get Invoice

Get Invoice launches with a free, watermark-free invoice editor for freelancers. The editor produces PDF and editable LaTeX from one generation engine. The hosted `/v1/` developer API follows once the web app has attracted users and the founder approves that phase. [Architecture](docs/ARCHITECTURE.md) · [Execution tracker](TODO.md)

The home page introduces Get Invoice with an interactive sample. Select **Create an invoice** to open the freelancer flow, then continue with Google to enter and preview an invoice. The **Agency workspace** link opens a coming-soon page by default.

## Run locally

Use Node 22.12 or later, pnpm 10.15.1 and a running Docker engine. From the project root, install dependencies and start the local app.

```sh
pnpm install --frozen-lockfile
docker build -t invoice-compliance-renderer:1 infra/invoice-renderer
pnpm dev:local
```

`pnpm dev:local` starts or reuses the local Supabase stack, provisions `billing@example.com`, and supplies the local configuration to Next.js. Run `pnpm dev:local you@example.com` to provision a different address locally. To test agency sign-in, set `AGENCY_SIGN_IN_ENABLED=true` in `.env.local` and restart the app. Open `http://localhost:3000/sign-in` and use the Mailpit link on the form to read the one-time code. Local mail stays in the test inbox. Keep the app terminal open while using it.

If you already have the local Supabase stack running, apply new migrations with `pnpm run supabase migration up --local`. Open **Invoice designer** from the workspace navigation and create an agency. Fill in the invoice number, company, client and line items. The preview compiles automatically. Save the draft and use **Version history** to download the PDF, editable LaTeX or ZIP with referenced image files. See the [API](docs/API.md) and [database](docs/DATABASE.md) contracts for configuration, permissions and limits.

In **Invoice details**, use **Invoice layout** to preview Ledger, Letterhead, Statement, Compact or Classic. Agency owners can store a layout with their branding under **Saved templates**.

Open **Members** to grant billing access to an existing verified account or revoke and restore access. For local development, provision a billing account with `pnpm dev:account billing-member@example.com` before granting access.

Open **Clients** to find billing details. Agency owners can add, edit, archive and restore records. In Invoice designer, use **Copy saved client** in **Company and client** to fill the draft and link it to the client’s billing rules. Owners can save the policy under **Client rules and evidence** and can copy a name-based policy into the form when setting up a new directory policy.

For manual configuration, start Supabase with `pnpm run supabase start`, copy `.env.example` to `.env.local`, set `SUPABASE_PUBLISHABLE_KEY` to the local publishable key, and run `pnpm dev`. Keep `APP_ORIGIN` identical to the browser URL. If a dev server is already running without Auth configuration, stop it before using `pnpm dev:local` or add the configuration to its `.env.local`. Use `pnpm dev:account billing@example.com` to provision a local account independently.

Run one dev server on port 3000. If Get Invoice is already open at `http://localhost:3000`, use that instance or stop it with Ctrl+C in its terminal before restarting.

The liveness response at `/api/health` works without identity configuration. Stop the local stack with `pnpm run supabase stop` when finished.

On Windows, set `npm_config_node_linker=hoisted` if your environment disallows dependency symlinks. If Docker Desktop is running the Linux engine and commands use another context, set `DOCKER_CONTEXT=desktop-linux` for the session.

### Freelancer Google sign-in

1. Create or select a Clerk development application. Enable Google for sign-up and sign-in under **SSO connections**. Use Google as the freelancer app’s social provider and keep the onboarding requirements limited to the profile it supplies. Clerk supports shared Google credentials for development. [Clerk Google setup](https://clerk.com/docs/guides/configure/auth-strategies/social-connections/google)
2. Add the matching `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` to `.env.local`. Keep `APP_ORIGIN` identical to the browser URL, including its port. Keep the secret key server-side and out of Git.
3. Restart the local app and open `/freelancer/sign-in`. Google sign-in or registration opens `/freelancer/create` directly. Fill in the invoice details, company, client and line items, then select **Preview invoice**. Preview uses the existing Docker renderer.

Open **Calculate GST, VAT or sales tax** to select a country, confirm a reference rate or enter one manually, and apply it to the current lines. After previewing the invoice, select **Prepare downloads** to get a PDF, editable LaTeX and a ZIP with any images. The local database must have the latest migrations. In Overleaf, upload the ZIP as a project and choose XeLaTeX before compiling.

In **Company and client**, save company details and client profiles for reuse on future invoices. Select a saved client to copy its billing information into the worksheet. Use each line’s tax menu to search for a country reference rate, select an applicable GST treatment, or enter a custom rate.

Open **Invoice history** to search saved invoices by number or client and download the original PDF, editable LaTeX or source ZIP. Preparing downloads saves an invoice to history.

Use **Payment status** to filter the history. **Mark paid** records a manual status change. **Mark unpaid** corrects it. The Unpaid filter includes overdue invoices. The original invoice and its downloads keep the payment amounts entered when it was saved.

Select **Remind client** on an unpaid or overdue invoice, check the saved recipient and message, then select **Send reminder**. `pnpm dev:local` sends reminders to the local Mailpit inbox. When using `pnpm dev`, set `REMINDER_MAILPIT_URL=http://127.0.0.1:54324` in `.env.local` to use that inbox. Live sending uses a server-only `REMINDER_SMTP_URL` and `REMINDER_FROM` address approved by the relay. SMTP requires TLS. [SMTP configuration](https://nodemailer.com/smtp)

For the Clerk browser tests, load the development keys into the Playwright process environment and set `CLERK_E2E=1`. The opt-in tests create and clean up disposable development users. `pnpm test:ui freelancer.browser.spec.mjs` covers the Google handoff and the signed-in editor. Use a development app with Google enabled. The Google consent screen requires an interactive Google identity for a live round trip.

## Verify a checkout

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:api
pnpm test:db
pnpm exec playwright install chromium
pnpm test:ui
pnpm audit
```

Run the API and UI checks after building. Keep the migrated local Supabase stack running for `test:db` and `test:ui`. The designer browser checks require the renderer image and `pdfinfo` and `pdftotext` from Poppler on `PATH`. Playwright launches a production Next server on port 3003, creates synthetic identities and uses the local Auth service. Its screenshots and generated QA PDFs are written under `test-results/auth`. Use `pnpm start` to serve the production build yourself.

## Continue development

- [Engineering guide](AGENTS.md) defines the feature workflow and quality requirements.
- [Execution tracker](TODO.md) records status, dependencies and acceptance criteria.
- [Architecture](docs/ARCHITECTURE.md) documents the current API and proposed data boundaries.
- [Decisions](docs/DECISIONS.md) explains the stack and trade-offs.
- [Initialization plan](docs/plans/FEATURE-001.md) and [implementation report](docs/reports/FEATURE-001-REPORT.md) capture the milestone.
- [Authentication plan](docs/plans/FEATURE-002.md) and [implementation report](docs/reports/FEATURE-002-REPORT.md) cover the sign-in flow.
- [Design system](docs/DESIGN.md) and [workspace UI report](docs/reports/FEATURE-003-REPORT.md) cover the invoice review interface and its browser verification.
- [Sign-in recovery and interface refresh](docs/reports/FEATURE-004-REPORT.md) records the local 503 fix and updated UI.
- [LaTeX invoice designer plan](docs/plans/FEATURE-006.md) and [implementation report](docs/reports/FEATURE-006-REPORT.md) cover draft authoring, rendering and private version history.
