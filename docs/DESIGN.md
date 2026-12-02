# Invoice Compliance design system

## Foundations

`src/app/globals.css` is the source for shared color, type, spacing, corner, focus and motion values. Use Aptos and Aptos Display, with the platform stack as a fallback. Use deep navy for navigation, blue for primary actions, near-white for the canvas and white for work surfaces. Reserve red, amber and green for explicit compliance states. Pair them with text such as **Blocker**, **Warning** and **Passed**. Space controls and surfaces on the 4px scale, use 8px corners for controls and use 12px corners on larger surfaces. Use borders for separation and a backdrop for modal depth. Shadow elevation is currently zero.

## Shared patterns

| Pattern | Where to reuse it |
| --- | --- |
| Actions | `.button-primary` for the screen's main action, `.button-secondary` for supporting actions and `.button-text` for low-emphasis controls. Keep focus visible and targets at least 44px high. |
| Inputs and notices | Follow the labeled sign-in `.field` pattern and the `.workspace-input` search pattern. Use `.notice` for inline feedback. Link field errors to the control and preserve values on failure. |
| Invoice tables | `.invoice-table` uses scoped headers, row buttons, aligned amounts and text status labels. Set `.tabular` for money, hours and counts. Put secondary metadata in the detail sheet at narrow widths. |
| Dialogs | `.workspace-dialog` uses native modal focus management. Use a labeled heading, a clear close control and Escape. The command palette adds an editable combobox and arrow-key selection. |
| Loading | `.skeleton` reserves the space of the content that's loading. Keep actions visible with a meaningful pending label when work starts from an existing view. |
| Navigation | The workspace shell has persistent page links, breadcrumbs and a keyboard-accessible search launcher. Link to implemented destinations. |
| Responsive layout | The workspace switches to horizontal navigation at 900px and a compact invoice table and bottom sheet at 600px. Sign-in collapses at 760px. Use safe-area padding and avoid viewport overflow. |

The workspace uses native controls and original CSS. Research sources and decisions are recorded in the relevant feature plan. [FEATURE-003 design research](plans/FEATURE-003.md#design-and-research).
