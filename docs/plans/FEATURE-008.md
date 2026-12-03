# FEATURE-008 · Overleaf export instructions

Branch `feature/008-overleaf-export-guide`, based on `b89ac20`.

An agency member who downloads editable LaTeX should be able to compile it in Overleaf with any invoice images. Place one short guide above the Version history downloads and associate it with the two source links. Use the existing muted text and keep the save action visually primary. The installed design reference informs the restrained treatment of supporting text.

Add matching instructions to `README.txt` when generating a source ZIP. Explain ZIP import, the main document, the XeLaTeX setting and where to keep the image files. Retain local compilation instructions. The API, authorization, renderer and storage schema stay the same. Historical ZIPs remain byte-for-byte intact, and repeat saves still reuse their existing versions. There are no new dependencies.

Verify the guidance and downloads on desktop and mobile with Playwright. Inspect a newly downloaded ZIP with a logo, signature and stamp, and confirm each image matches a filename in the TeX source. Check that the guidance is relevant only once downloads are available.
