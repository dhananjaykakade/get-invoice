# FEATURE-023 · Hold agency sign-in for the freelancer launch

Visitors who follow the agency link or open `/sign-in` directly see that the agency workspace is coming soon. The only primary action takes them to freelancer sign-in. Reuse the existing sign-in layout, restrained type hierarchy and Radix button. Link labels identify the agency workspace from both entry points.

On the server, a single opt-in setting controls the sign-in form and both email-code operations. With the setting off, the two operations return `403 AGENCY_SIGN_IN_CLOSED` before contacting the identity provider. A stale form explains that sign-in is closed. Existing agency sessions can still sign out, and setting `AGENCY_SIGN_IN_ENABLED=true` restores the provisioned flow for a private environment. Freelancer sign-in keeps using Clerk.

This changes web entry and the existing auth route only. Existing workspace authorization, agency storage and account data require no migration, and no new dependencies or public API work are needed. No release date is promised.

Verify the home and freelancer entry links, bookmarked sign-in URL, desktop keyboard and mobile touch paths, the closed response for both auth operations and the enabled agency code flow. Capture the closed screen on desktop and mobile.
