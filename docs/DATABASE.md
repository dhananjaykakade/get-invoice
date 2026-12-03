# Invoice designer database

Apply the `invoice_designer` and `invoice_designer_role_access` migrations with `pnpm run supabase migration up --local`. The schema is additive and leaves previously provisioned accounts in place.

| Table in `invoice_workbench` | Purpose and invariants |
| --- | --- |
| `agencies` | One self-provisioned owner agency per Auth identity. |
| `memberships` | Composite `(agency_id, user_id)` and explicit active owner or billing role. Owners manage billing access and revocation preserves the membership row. |
| `templates` | Company and layout settings per agency. Case-insensitive unique names and at most one default per agency. |
| `client_rules` | Append-only versions keyed by `(agency_id, client_key, version)`. Rules express PO, hours and named documents. |
| `clients` | Reusable billing details with a composite `(agency_id, id)` key, case-insensitive unique name, archived flag and revision. Active members read their agency’s records. Owners write. |
| `invoices` | Tenant-owned logical invoice, with a unique invoice number in each agency. |
| `versions` | Immutable stored input and findings, renderer/policy references, content hash, PDF, TeX and source ZIP. Foreign keys bind invoice, rule and author to the same agency. |
| `events` | Append-only draft generation and template or rule change events with actor, subject and time. |

Server transactions switch to the restricted, non-owning `invoice_app` role and set the verified user ID in transaction-local configuration. Application queries also check active membership. RLS scopes reads and writes. Owners manage templates and policies; billing members can read agency data and create drafts. The browser Auth roles have no direct schema access. No elevated key or DB connection string belongs in a client bundle. A deployment should use a dedicated backend login granted `invoice_app`, with credentials in secret storage and an authenticated TLS database connection. Use the local CLI connection only for local development.

Draft generation locks an agency, reads its latest client policy, and deduplicates on a unique SHA-256 key derived from normalized input, policy revision and renderer revision. A new snapshot and audit event commit together. The API never updates or deletes historical artifacts. Limits are 30 templates, 300 policy revisions and 100 draft versions or 25 MB of draft artifacts and snapshot data per agency. Archive and retention operations remain separate work. Back up the schema before any administrative removal. History refers to the exact bounded source and PDF bytes.

The agency membership migration adds two narrowly scoped functions that run with the schema owner’s privileges. Each checks the active owner context before reading the roster or mutating a billing row. The mutation is serialized per agency and writes `membership.granted`, `membership.revoked` or `membership.restored` only when access changes. These audit events store target IDs and remain owner-only. The request role has no direct access to the account directory or membership updates.

The client migration adds a directory without backfilling draft or rule rows. The request role cannot move or delete clients. Archives retain the UUID and reserve the name. Edits and archive changes lock the selected row and check its revision before writing. Each real change records a client UUID and actor in `events` in the same transaction. Invoice snapshots retain their copied billing fields and legacy policy reference.
