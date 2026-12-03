# FEATURE-014 · Freelancer registration with Google

Approved onboarding slice `AUTH-05` on `feature/014-freelancer-google-sign-in`.

## Workflow and design

A freelancer opens Get Invoice and continues with Google through Clerk. The first Google sign-in creates their account. Returning users use the same flow. Both land directly in the invoice editor, where they can enter invoice details, see exact totals and preview a finished invoice. Company preferences, tax registration, branding and payment setup are optional. The first-invoice download workflow is tracked under `WEB-07`.

The sign-in page prioritizes a single Google action and uses Clerk’s prebuilt sign-in-or-up component to handle OAuth redirects, retries and any verification required by the provider. Apply Get Invoice’s typography, paper surface and teal accent. Keep the existing agency sign-in available as a secondary link. In the editor, reuse Radix controls, the existing invoice field groups and the paper preview surface. Apply the installed Airtable reference’s flat surfaces and aligned form groups. A narrow layout uses a single column and a link to the preview. Provide waiting, success and recoverable error states without clearing input.

## Identity, API and storage

- Pin Clerk’s Next.js SDK. Keep Supabase email-code sign-in and agency authorization on their existing routes. Clerk handles freelancer registration, sign-in and sign-out. Verify the Clerk session server-side and limit authorized parties to the configured application origin. Never infer agency access from Google email or Clerk identity.
- Protect the freelancer editor and its same-origin preview API. Preview accepts the existing validated invoice shape and uses the shared finished renderer. Bound request bodies, request rates and worker resource usage. Suppress provider and renderer diagnostics in client errors.
- Keep unsubmitted input in the editor and use read-only previews. The identity provider owns the new account. This slice changes no database schema or saved agency documents. Private finished document delivery, durable account ownership and the hosted API remain separate integration work under `WEB-07` and `API-03`.

## Acceptance

- Verify the Google entry, fixed post-auth destination, server editor guard, valid first preview, failures and retained fields, and protected preview requests in Playwright on desktop and mobile. Use Clerk’s development testing helper and disposable users for the signed-in editor. When a Google test identity is available, verify the live provider round trip. Preserve the existing agency suites. Review responsive screenshots, dependency advisories, secrets, and any checks that require external access.
