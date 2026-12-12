# CSV Diff Desk

Compare two CSV exports by a key such as a product, inventory, or record ID. The app shows added, removed and changed keys, exact before/after cell values, and any duplicate or blank keys. Try **Try sample data** for a fictional room inventory.

1. Choose **Before** and **After** files. CSVs must be UTF-8 with a header row and compatible columns.
2. Choose a shared key column. Comparison uses exact values, including case, whitespace and leading zeroes.
3. Review the results, select a category if useful, and download a CSV report of all row differences.

The parser accepts comma, semicolon or tab delimited input, escaped quotes and multiline quoted values. Delimiter detection uses the header; select it manually if needed. Headers are trimmed and must be unique. Only shared columns are compared; file-only columns are reported separately. An empty key is excluded and reported by line. If any file has multiple rows with the same key, that key is reported once and excluded from matching. The report contains one row per key or blank record. Changed values appear together as JSON in the Changes column so delimiter and newline characters stay unambiguous. Recognized formula prefixes are prefixed with an apostrophe in the export; do not rely on spreadsheet auto-detection to protect untrusted CSV data.

Limits: 2 MiB per file, 15,000 data rows per file, 100 columns and 32,768 characters per cell. The preview intentionally truncates long values and shows up to 150 results at a time; the download contains the full row-difference report.

## Run locally

From the repository root, run `python3 -m http.server 8000 --bind 127.0.0.1`, then open <http://localhost:8000>. A static HTTP host is required for JavaScript modules. The app has no dependencies, build step, network uploads, or analytics. Data lives in browser memory and is cleared by closing/reloading the tab. Run `npm test` with Node.js 20+.

Contributors can add synthetic parser and comparison fixtures under `examples/` or unit tests under `tests/`. Please do not attach real exports to issues. Licensed under MIT.
