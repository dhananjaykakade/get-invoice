# FEATURE-008 · Overleaf export instructions

Status **Approved**. Branch `feature/008-overleaf-export-guide`. Implementation commit `e2a0b0e777b1d1cf4e35696b09bf850d6041363d`.

## Workflow

In **Version history**, the guide above the downloads explains how to import the Source package ZIP, select XeLaTeX, set `invoice.tex` as the main document and recompile. The two source links reference the visible instructions for assistive technology. The `README.txt` in each newly generated ZIP also covers uploading the referenced PNG files to an existing project and compiling locally with shell escape disabled. The wording follows [Overleaf’s compiler guide](https://docs.overleaf.com/getting-started/recompiling-your-project/selecting-a-tex-live-version-and-latex-compiler) and [ZIP upload guide](https://docs.overleaf.com/managing-projects-and-files/uploading-a-project).

`editor.tsx` and `renderer.ts` provide the guide. The API, storage schema, renderer revision and dependency lockfile stayed the same. Archived ZIPs retain their original bytes, including their original README. The visible guide applies to those downloads as well. Existing upload limits, authorization and isolated rendering still apply.

## Verification

- `pnpm test` passed 10 checks. `pnpm build` passed, including TypeScript. `pnpm test:api` passed the production health test.
- `pnpm test:db` passed 18 assertions, including restricted-role and cross-agency checks. `pnpm audit` reported no known npm vulnerabilities.
- `pnpm test:ui` passed 11 desktop and mobile checks. The shared authenticated artifact case ran on desktop only. The suite exercised empty history, the visible and accessible guide after saving, and a generated ZIP with all three PNG assets. It validated the image signatures and checked the filenames referenced by the TeX. The Overleaf steps were verified against its documentation and compilation ran in the local XeLaTeX worker.

[Desktop capture](artifacts/feature-008/overleaf-help-desktop.png) · [Mobile capture](artifacts/feature-008/overleaf-help-mobile.png)

## Next slice

Owner-managed memberships was approved as [FEATURE-009](FEATURE-009-REPORT.md).
