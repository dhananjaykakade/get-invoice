# FEATURE-020 · Freelancer invoice history

A signed-in freelancer can find an old invoice by its identifier or client and download the original PDF, LaTeX or source ZIP. Add a History tab next to Create invoice, with current-page indication and existing sign-out behavior. Keep PDF the visible row action and put the two source formats in a keyboard-accessible menu. Reuse the current Radix controls, paper and teal tokens, and the design guide's flat ledger pattern. On mobile retain the identifier, client, amount and actions without horizontal scrolling.

The server page verifies the Clerk session and reads a narrow projection of the immutable documents under the existing freelancer row-level policy. Order by latest saved date with a stable tie-breaker. The current account quota bounds the client-side search set. Use the existing private download routes, which verify ownership on every request. List only invoice identifiers, client names, dates, currency and totals. No new API, writes, schema changes, dependencies or recalculation.

Cover empty, loading, no-match, error and populated states. Verify desktop/mobile navigation, keyboard and touch access, search, repeated invoice numbers, original artifact bytes, and denial across accounts and after sign-out. Exercise the real restricted database role and preserve the agency workflow.
