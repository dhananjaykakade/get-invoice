# FEATURE-016 · Freelancer form polish

**Completed for local development.** Branch `feature/016-freelancer-form-polish`. Implementation commit `df618ad221644aea00e02bf77e0cad89d106ad17`.

## Workflow and implementation

- `/freelancer/create` groups the form as a worksheet with quick links to invoice details, company and client, and line items. On desktop, the rendered document sits beside the worksheet. On mobile, **View preview** jumps to the document. The preview panel explains the empty state and shows when the rendered document is current.
- The freelancer route loads Astryx's precompiled styles and wraps the editor in its Neutral theme. The editor uses Astryx text inputs, text areas and the pending-state preview button. Date and file inputs use native pickers. Shared field definitions keep Radix controls as the agency default. The route, editor, stylesheet and shared field component contain the implementation. The Playwright spec covers section navigation and captures the empty state.
- The change reuses the existing input state, validation, totals and authenticated renderer. It introduces no API, database, storage or authorization changes. The existing upload handling, security checks and redacted logs continue to apply.

## Dependencies and design resources

- Installed `@astryxdesign/core@0.7.19` and `@astryxdesign/theme-neutral@0.7.19` with their StyleX peer `@stylexjs/stylex@0.19.2`. The packages are MIT-licensed. The published CSS integrates without a build plugin. The optional Astryx CLI requires Node 22.13 or newer, so the integration used the package guides, declarations and published stylesheet. [Astryx core documentation](https://github.com/meta/astryx/blob/main/packages/core/README.md)
- Installed the following Codex skills under `~/.codex/skills`. The project engineering guide records when to apply them. They add no app runtime dependencies.

  | Skill | Installed revision |
  | --- | --- |
  | [Ponytail](https://github.com/DietrichGebert/ponytail) | `ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10` |
  | [Hallmark](https://github.com/Nutlope/hallmark) | `04977e15f3dfd6ee4b74c887dac3eb52665d6c92` |
  | [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | `10228aa6ab781b803a3f3fe9e47c19344376d728` |

## Verification

- `pnpm typecheck`, `pnpm build`, `pnpm test` (10 checks), `pnpm test:api` (1 check) and `pnpm test:db` (72 checks) passed. `pnpm audit` reported no known vulnerabilities.
- Ten Playwright cases passed in desktop and mobile Chrome. They exercised the landing entry point, signed-out and signed-in freelancer navigation, the Google OAuth handoff, section links, validation and preview recovery, invoice calculation and rendering, and the existing agency draft and download flow. The tests used disposable Clerk development sessions. The Google check stops at the provider handoff.
- Reproduce the selection with `pnpm test:ui --grep 'freelancer|Google sign-in|the editor renders, validates and downloads an agency draft'` and local Clerk, Supabase and renderer configuration. The local run used a test-only Playwright config to select Chrome and provide the Clerk development credentials.
- Screenshot review used synthetic data. [Desktop worksheet](artifacts/feature-016/freelancer-editor-desktop.png) · [Mobile worksheet](artifacts/feature-016/freelancer-editor-mobile.png) · [Mobile preview](artifacts/feature-016/freelancer-mobile-preview.png) · [Desktop empty preview](artifacts/feature-016/freelancer-empty-desktop.png) · [Mobile empty preview](artifacts/feature-016/freelancer-empty-mobile.png)

## Next slice

`WEB-07` connects freelancer identity to document ownership and delivers the first invoice's PDF and editable TeX downloads. [Execution tracker](../../TODO.md)
