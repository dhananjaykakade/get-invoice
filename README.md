# Invoice Compliance SaaS

Invoice Compliance helps service agencies check billed hours, purchase orders and supporting documents against each client's requirements before submission. Provisioned accounts can sign in with an email code, explore a sample invoice review queue and manage their session from Account.

## Run locally

Use Node 22.12 or later, pnpm 10.15.1 and a running Docker engine. From the project root, install dependencies, start the local identity stack and provision a synthetic account.

```sh
pnpm install --frozen-lockfile
pnpm run supabase start
pnpm dev:account billing@example.com
```

Copy `.env.example` to `.env.local` and set `SUPABASE_PUBLISHABLE_KEY` to the local publishable key that `pnpm run supabase status` displays. Keep the origin in that file identical to the browser URL. Then start Next.js.

```sh
pnpm dev
```

Open `http://localhost:3000/sign-in`, request a code for `billing@example.com` and read it in Mailpit at `http://127.0.0.1:54324`. The liveness response at `/api/health` also works without identity configuration. Stop the local stack with `pnpm run supabase stop` when finished.

On Windows, set `npm_config_node_linker=hoisted` if your environment disallows dependency symlinks. If Docker Desktop is running the Linux engine and commands use another context, set `DOCKER_CONTEXT=desktop-linux` for the session.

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

Run the API and UI checks after building. Keep the local Supabase stack running for `test:db` and `test:ui`. Playwright launches a production Next server on port 3003, creates synthetic identities and reads Mailpit. Its screenshots are written under `test-results/auth`. Use `pnpm start` to serve the production build yourself.

## Continue development

- [Engineering guide](AGENTS.md) defines the feature workflow and quality requirements.
- [Execution tracker](TODO.md) records status, dependencies and acceptance criteria.
- [Architecture](docs/ARCHITECTURE.md) documents the current API and proposed data boundaries.
- [Decisions](docs/DECISIONS.md) explains the stack and trade-offs.
- [Initialization plan](docs/plans/FEATURE-001.md) and [implementation report](docs/reports/FEATURE-001-REPORT.md) capture the milestone.
- [Authentication plan](docs/plans/FEATURE-002.md) and [implementation report](docs/reports/FEATURE-002-REPORT.md) cover the sign-in flow.
- [Design system](docs/DESIGN.md) and [workspace UI report](docs/reports/FEATURE-003-REPORT.md) cover the invoice review interface and its browser verification.
