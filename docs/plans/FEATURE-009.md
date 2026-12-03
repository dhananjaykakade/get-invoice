# FEATURE-009 · Owner-managed agency memberships

Approved after FEATURE-008. Branch `feature/009-agency-memberships` from `172a6b9`.

## Workflow and design

An owner opens **Members** in the workspace or command palette, selects an owned agency if needed, and grants billing access by verified account email. The same screen lists members with explicit role and access labels. Revocation uses a native confirmation dialog; a revoked row remains available to restore. Reuse Radix controls, the workspace dialog and skeleton, and the installed design reference’s restrained dividers and aligned records. At phone widths each row keeps email, role, status and action readable. The primary action is **Grant billing access**.

| Actor | Permissions |
| --- | --- |
| Active owner | List members of that agency and grant, revoke or restore billing access. Owner memberships are protected. |
| Active billing member | Retain the existing invoice workflow. The member roster and mutations are forbidden. |
| Former member or unrelated identity | Agency roster and data access return an unavailable resource. |

## Storage, API and safety

Reuse verified Supabase identities and the composite membership key. Extend `/api/invoices/memberships?agency=…` with a private GET roster and same-origin POST grant or access-state mutation. Check owner membership server-side and inside the database functions. Use narrow owner-gated functions so the request role never receives direct access to `auth.users` or direct access-state writes. Match exact normalized email for confirmed, eligible accounts. No signup, invitations, ownership transfer or new dependencies are part of this slice.

Serialize changes per agency, keep revoked rows for historical references, and audit real transitions in the same transaction. Duplicate grants and repeated access-state changes are no-ops. An inactive billing member must be restored explicitly. Reject unknown addresses, foreign agencies or target IDs, self-revocation and other owner mutations. Retain successful list and form state when operations fail. Show an empty agency state with the existing agency setup entry point.

## Verification

Use pgTAP under the restricted database role and authenticated Playwright at desktop and mobile sizes. Cover grant, duplicate, failed lookup, revoke cancellation and confirmation, restoration, session access on the next invoice request, non-owner and cross-agency denials, audit count, and mobile layout. Capture synthetic screenshots with no real member data.
