# Get Invoice design system

## Foundations

`src/app/globals.css` defines shared color, type, spacing, corners, focus and motion. Use Georgia for the major page headings, Aptos or the system stack for controls and tables, and Cascadia Mono for invoice identifiers. Use ink on paper, a restrained teal for the primary action, and narrow rules for emphasis and separation. Compliance status uses Radix badges with explicit text such as **Blocker**, **Warning** and **Passed**. Space controls and surfaces on the 4px scale and use a backdrop for modal depth.

## Shared patterns

| Pattern | Where to reuse it |
| --- | --- |
| Actions | Use Radix `Button` for primary and text actions and the existing `.button-secondary` for native dialog and reset controls. Keep focus visible and targets at least 44px high. |
| Inputs and notices | Use Radix `TextField.Root` with an explicit label and `Callout` for inline errors. Link errors to the control and preserve input on failure. |
| Invoice tables | Use Radix `Table` with scoped headers, row buttons and aligned amounts. Keep the result count, search and status filters at the table edge. Pair each readiness label with the finding that drove it. Set `.tabular` for money, hours and counts. Put secondary metadata in the detail sheet at narrow widths. |
| Review details | Present the findings in order of impact. Put expected and actual values in aligned columns before the explanation. Keep the close control visible while details scroll. |
| Dialogs | `.workspace-dialog` uses native modal focus management. Use a labeled heading, a clear close control and Escape. The command palette adds an editable combobox and arrow-key selection. |
| Loading | `.skeleton` reserves the space of the content that's loading. Keep actions visible with a meaningful pending label when work starts from an existing view. |
| Navigation | The workspace shell has persistent page links, breadcrumbs and a keyboard-accessible search launcher. Link to implemented destinations. |
| Responsive layout | The workspace switches to horizontal navigation at 900px and a compact invoice table and bottom sheet at 600px. Sign-in collapses at 800px. Use safe-area padding and avoid viewport overflow. |

Radix Themes `3.3.0` provides buttons, inputs, callouts, spinners, badges and tables, and Radix Icons `1.3.2` provides the line icon set. Both are MIT-licensed. Keep the existing native dialogs for focus management and the app's keyboard search. [FEATURE-004 design research](plans/FEATURE-004.md#workflow-and-design).

The freelancer invoice worksheet uses Astryx `TextInput`, `TextArea` and `Button` with the Neutral theme and precompiled CSS. Scope the integration to the editor route and use the project’s paper, ink, teal and focus tokens. The shared invoice field groups continue to use the existing agency controls by default. [FEATURE-016 plan](plans/FEATURE-016.md)

The first-invoice flow uses a collapsible tax calculator inside the line-item section. Selecting a country suggests a rate when available. Applying the rate is a separate action. The document preview carries the download controls and a visible message when edits make the preview stale. [FEATURE-018 plan](plans/FEATURE-018.md)

The freelancer worksheet keeps saved contact actions with company and client details. Each line has a searchable tax popover with a custom rate action. The filtered tax choices inherit the country from the existing calculator. [FEATURE-019 plan](plans/FEATURE-019.md)

Freelancer history uses a searchable ledger with a direct PDF action and a menu for editable source formats. Narrow layouts keep the invoice, client, dates, total and actions together without horizontal scrolling. [FEATURE-020 plan](plans/FEATURE-020.md)

If history fails to load, show a readable error and one **Try again** action. Use the dark error text token on the red callout and the shared teal for the recovery button. [FEATURE-024 plan](plans/FEATURE-024.md)

Payment tracking places a text status and a reversible action with the invoice number, and puts the status filter beside search. The due date stays visible on narrow layouts. The ledger confirms status only after the server records the change. [FEATURE-021 plan](plans/FEATURE-021.md)

The reminder action opens a review dialog showing the recipient, subject and message. Sending requires a separate confirmation. Show loading and delivery feedback near that action, and restore focus to the row when the dialog closes. [FEATURE-022 plan](plans/FEATURE-022.md)

The closed agency entry uses a single heading to announce availability and one action to continue to freelancer sign-in. Keep workspace entry labels consistent and reuse the existing sign-in layout and primary button. [FEATURE-023 plan](plans/FEATURE-023.md)
