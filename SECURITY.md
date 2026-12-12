# Security and privacy

Open a private advisory from **Security → Report a vulnerability** if the repository has
enabled it. Otherwise ask the maintainer for a private channel without disclosing details
in a public issue. Include the affected version, browser, impact, and reproduction using
synthetic inputs. Never include personal data or credentials in a report. The current
release is the supported line on a best-effort basis.

No backend, analytics, or third-party assets. The hosting provider can log normal
page loads. The app does not intentionally send user input to the host. Trust the
origin you load it from, especially before opening sensitive files; use a verified
release on localhost if appropriate. Exports are ordinary unencrypted files.

The app does not deliberately persist inputs in browser storage. Reloading clears
the working session; browser, OS, clipboard, printer, and download history may retain
information independently.
