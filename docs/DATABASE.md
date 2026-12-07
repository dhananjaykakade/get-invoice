# Invoice designer database

Apply the `invoice_designer` and `invoice_designer_role_access` migrations with `pnpm run supabase migration up --local`. The schema is additive and leaves previously provisioned accounts in place.

| Table in `invoice_workbench` | Purpose and invariants |
| --- | --- |
| `agencies` | One self-provisioned owner agency per Auth identity. |
| `memberships` | Composite `(agency_id, user_id)` and explicit active owner or billing role. Owners manage billing access and revocation preserves the membership row. |
| `templates` | Company and layout settings per agency. Case-insensitive unique names and at most one default per agency. |
| `client_rules` | Append-only versions keyed by `(agency_id, client_key, version)`. Rules express PO, hours and named documents. |
| `directory_client_rules` | Append-only policy revisions keyed by `(agency_id, client_id, version)`. Clients and rules share an agency through a composite foreign key. Owner writes require an active client. |
| `clients` | Reusable billing details with a composite `(agency_id, id)` key, case-insensitive unique name, archived flag and revision. Active members read their agency’s records. Owners write. |
| `invoices` | Tenant-owned logical invoice, with a unique invoice number in each agency. |
| `versions` | Immutable stored input and findings, renderer/policy references, content hash, PDF, TeX and source ZIP. Foreign keys bind invoice, rule and author to the same agency. |
| `invoice_documents` | Immutable finished artifacts, normalized input snapshot and renderer revision, keyed by account ID and document UUID. Identical inputs are deduplicated by renderer revision and content hash within an account. |
| `freelancer_invoice_documents` | The same immutable artifact contract for verified Clerk user IDs. A separate row-level policy context binds access to the Clerk owner. |
| `freelancer_invoice_payment_events` | Append-only paid or unpaid changes with a version and timestamp. A composite foreign key binds each event to its owner's document. |
| `freelancer_invoice_reminders` | Owner-scoped reminder attempts keyed by request UUID. The invoice reference must belong to the same owner. |
| `freelancer_contacts` | One mutable company profile and up to 200 stable client contacts per verified Clerk user. The owner-scoped transaction can list and upsert its own contacts. Each invoice keeps its own copied details. |
| `events` | Append-only draft generation and template or rule change events with actor, subject and time. |

Server transactions switch to the restricted, non-owning `invoice_app` role and set the verified user ID in transaction-local configuration. Application queries also check active membership. RLS scopes reads and writes. Owners manage templates and policies; billing members can read agency data and create drafts. The browser Auth roles have no direct schema access. No elevated key or DB connection string belongs in a client bundle. A deployment should use a dedicated backend login granted `invoice_app`, with credentials in secret storage and an authenticated TLS database connection. Use the local CLI connection only for local development.

Draft generation locks an agency, reads its latest client policy, and deduplicates on a unique SHA-256 key derived from normalized input, policy revision and renderer revision. A new snapshot and audit event commit together. The API never updates or deletes historical artifacts. Limits are 30 templates, 300 policy revisions and 100 draft versions or 25 MB of draft artifacts and snapshot data per agency. Archive and retention operations remain separate work. Back up the schema before any administrative removal. History refers to the exact bounded source and PDF bytes.

The agency membership migration adds two narrowly scoped functions that run with the schema owner’s privileges. Each checks the active owner context before reading the roster or mutating a billing row. The mutation is serialized per agency and writes `membership.granted`, `membership.revoked` or `membership.restored` only when access changes. These audit events store target IDs and remain owner-only. The request role has no direct access to the account directory or membership updates.

The client migration adds a directory without backfilling draft or rule rows. The request role cannot move or delete clients. Archives retain the UUID and reserve the name. Edits and archive changes lock the selected row and check its revision before writing. Each real change records a client UUID and actor in `events` in the same transaction. Invoice snapshots retain their copied billing fields and legacy policy reference.

The directory rules migration copies matching legacy revisions, including their timestamps and original revision numbers, for exact normalized names within an agency. Original rule and invoice rows are untouched. New linked versions store `client_id` and, when a policy was applied, `directory_rule_version`. Composite foreign keys prevent cross-agency and nonexistent revisions. A version stores either a directory policy reference or the original name-based reference. Directory and legacy rule histories each have a 300-revision cap per agency for future writes.

The private documents migration adds a separate account-scoped table without rewriting agency data. The restricted app role can read or insert rows only for the verified transaction actor. It cannot update or delete documents. Administrative deletion of an Auth account cascades to its finished documents. Publication stores the snapshot and complete artifact set in one transaction. An account lock serializes the final replay and quota checks. The local storage bounds are 100 documents and 25 MB of combined snapshot and artifact data per account. These are storage safeguards. Hosted fair-use limits depend on measured costs.

Freelancer payment events use the Clerk owner context. The app role has read and insert grants. A document-scoped transaction lock protects the latest version check and append. There is no backfill of payment events for existing documents. Their published balance supplies the initial paid or unpaid status.

Reminder reservations start pending. The app role can move a pending reservation to sent, failed or unconfirmed. Terminal results cannot be rewritten through that role. The database records attempt state and time alongside the owning invoice UUID, without copying email addresses or content out of their snapshot.

Freelancer publication uses the same local storage bounds. Clerk identifiers live in a separate table and are assigned to the transaction only after Clerk session verification. The local workflow does not yet handle Clerk account deletion events or artifact retention.
