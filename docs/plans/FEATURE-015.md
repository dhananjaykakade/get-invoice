# FEATURE-015 · Public landing page

The requested landing page ships as `WEB-08` on `feature/015-get-invoice-landing`.

## Visitor workflow and design

A visitor sees what Get Invoice does, explores a synthetic invoice, then selects **Create an invoice**. That action opens the authenticated freelancer flow. A separate agency sign-in link preserves access to the existing workspace. The public route is `/`.

The supplied [Cold Email Crowd Hero](https://docs.21st.dev/%40floodesign/components/cold-email-crowd-hero) uses a centered headline, paired actions and a moving foreground. Use those patterns on the landing page. Replace the crowd with original invoice sheets moving across staggered lanes. Use an invoice preview step in place of the outreach signal and reply. Let visitors pause the scene and show a static composition under reduced motion. Retain the interactive invoice example below the hero. The installed Airtable reference guides whitespace and hairline dividers. The existing Georgia display type, paper surfaces and teal controls tie the page to the editor.

The supplied component also includes a different product’s brand, placeholder links, remote images and an ambient animation loop. The landing page uses original invoice markup, working destinations and the existing UI library. It requires no new dependencies, remote assets or changes to auth, data storage, writes, APIs, quotas or deployment. Download and hosted API copy stays aligned with availability. Returning users can sign in through the same freelancer route.

## Verification

Use Playwright at desktop and mobile sizes to check public entry, the primary action, the agency link, sample steps, keyboard focus, reduced motion and page width. Capture synthetic screenshots and inspect headings, controls, wrapping and figures. Run unit and production build checks. The page needs no database and can render without Clerk configuration. The existing workspace and sign-in route tests continue to cover their own flows.
