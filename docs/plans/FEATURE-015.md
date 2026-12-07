# FEATURE-015 · Public landing page

The requested landing page ships as `WEB-08` on `feature/015-get-invoice-landing`.

## Visitor workflow and design

A visitor sees what Get Invoice does, explores a synthetic invoice, then selects **Create an invoice**. That action opens the authenticated freelancer flow. A separate agency sign-in link preserves access to the existing workspace. The public route is `/`.

The supplied React hero uses a strong typographic hierarchy, a pair of actions and a sequence that illustrates a product workflow. Adapt that sequence to invoice details, layout and preview. Use a user-controlled example with a brief transition that respects reduced motion. Use the installed Airtable reference for whitespace, hairline dividers and flat surfaces. The existing Georgia display type, system body type, teal controls and Radix styles carry the same identity into the editor. Display a labeled example and calculate its figures using the invoice domain. At narrow widths, retain the sign-in paths and stack the hero and example.

The supplied component also includes a different product’s brand, placeholder links, remote images and an ambient animation loop. The landing page uses original invoice markup, working destinations and the existing UI library. It requires no new dependencies, remote assets or changes to auth, data storage, writes, APIs, quotas or deployment. Download and hosted API copy stays aligned with availability. Returning users can sign in through the same freelancer route.

## Verification

Use Playwright at desktop and mobile sizes to check public entry, the primary action, the agency link, sample steps, keyboard focus, reduced motion and page width. Capture synthetic screenshots and inspect headings, controls, wrapping and figures. Run unit and production build checks. The page needs no database and can render without Clerk configuration. The existing workspace and sign-in route tests continue to cover their own flows.
