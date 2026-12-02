# Invoice Compliance SaaS

This project will help small service agencies check invoice hours, purchase orders and supporting documents against each client's submission requirements. FEATURE-001 establishes the repository and a runnable Next.js + TypeScript foundation.

## Run locally

Use Node 22.12 or later and pnpm 10.15.1. Run these commands inside invoice-compliance-saas. The foundation needs no environment variables or external services.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open http://localhost:3000/api/health for the JSON liveness response. The first customer-facing screen belongs to FEATURE-002. On a Windows environment that disallows dependency symlinks, pnpm supports a hoisted install via the npm_config_node_linker=hoisted environment setting.

## Verify a checkout

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm test:api
```

The API test starts and stops a production Next server. Build before running it. Use pnpm start to run the production build yourself.

## Continue development

- [Engineering guide](AGENTS.md) defines the feature workflow and quality requirements.
- [Execution tracker](TODO.md) records status, dependencies and acceptance criteria.
- [Architecture](docs/ARCHITECTURE.md) documents the current API and proposed data boundaries.
- [Decisions](docs/DECISIONS.md) explains the stack and trade-offs.
- [Initialization plan](docs/plans/FEATURE-001.md) and [implementation report](docs/reports/FEATURE-001-REPORT.md) capture the milestone.
- [Tests](tests/) cover the tracker and production HTTP behavior. Add database integration and browser coverage with their first applicable features.

Development is paused after initialization pending approval for FEATURE-002.
