# FEATURE-011 · Billing rules by client ID

Approved after FEATURE-010. Branch `feature/011-client-billing-rules` from `4d097c7`.

## Workflow

An owner selects a directory client in Invoice Designer and saves the same PO, hours and evidence requirements. The rules panel identifies the directory client and revision. For a directory client without rules, the owner can copy a name-based policy into the form, review it, and save. Billing members can apply the directory policy to drafts and enter evidence. Reuse the existing designer sections, labeled controls and findings. The installed design reference informs the compact form hierarchy and restrained status treatment.

## Storage and compatibility

Add append-only directory rule revisions keyed by `(agency_id, client_id, version)`. The migration copies legacy revisions only when the stored normalized name matches a directory client in the same agency. Legacy rows and invoice versions remain intact. Manual invoices without a client ID use legacy rules as before. Explicitly linked invoices use the stable ID even if the printable recipient name changes. Directory rules can still be read for archived clients, so historical drafts can be reopened. Rule edits require an active client and an agency owner.

Add optional `clientId` to invoice input and support either the directory ID and expected revision, or the existing `client` name on the rules endpoint. New saved versions with a client ID reference the directory client and exact policy revision through composite foreign keys. Requests without an ID retain their existing fingerprint and legacy reference. Restrict all reads and writes by verified membership and RLS. Review the latest revision explicitly after a stale edit. Keep API actions within the existing transaction, revision caps and request limits. No packages or renderer changes are needed.

## Verification

Verify copied migration data with matched and unmatched users and two agencies. Test stable policies across directory rename, manual rule compatibility, immutable older downloads and snapshots, owner-only writes, foreign client rejection, and desktop/mobile design and keyboard or touch interaction against the local app.
