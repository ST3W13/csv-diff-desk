# Publish the static app

Run `npm test` and `npm run build`. Deploy only `dist/` to a trusted HTTPS
origin dedicated to static apps. In GitHub Pages, select **GitHub Actions** as the
source, then manually run **Publish GitHub Pages** from the default branch.
CI runs without write access or persisted credentials; deployment is separately
scoped and does not run from pull requests. Actions are pinned to full SHAs.

Check the live landing page, synthetic example and export before sharing the URL.
Keep private vulnerability reporting enabled when available. Review public issue
attachments and remove real personal data promptly if someone posts it.
