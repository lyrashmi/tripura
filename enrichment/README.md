# Tripura dictionary releases

Use Node 20, Python 3.11 or newer with SQLite JSON support, curl and Linux on the VPS. Run from the repository root with a single writer. Install dependencies with `npm ci` on a fresh checkout. Preserve the site's existing `sitemap-static.xml` and live word directory. Source snapshots, reviews, preview, staging and rollback data live one level outside the site in `../tripura-data`. Keep that directory private and on the same filesystem.

1. Run `npm run enrich:fetch` to download missing [Cologne source texts](https://github.com/sanskrit-lexicon/csl-orig) and edition headers. Add `-- --refresh` for fresh copies. Keep prior copies of source snapshots if reproducing an older release.
2. Run `npm run enrich:parse` and `npm run enrich:match`. The SQLite database retains the raw source bodies and IDs. The manifest records source URLs, dates and checksums. Inspect `review.jsonl` for case collisions without an exact match.
3. Optionally run `npm run enrich:import -- file.jsonl file.csv` with the complete reviewed set of additional notes. A successful import replaces the previous notes snapshot. Check `notes-review.jsonl` for rejects.
4. Run `npm run enrich:preview` and inspect the 100 pages under `preview/word`. Preview links point to production URLs. Run `npm run enrich:build` for all pages. Review `stage/stats.json` and `stage/review.jsonl`. A held record leaves other definitions intact.
5. Run `npm test` and `npm run enrich:verify`. Run `npm run enrich:publish` to repeat validation, exchange the word directories, and update the sitemaps. Keep the printed backup directory until the site is checked. The previous word tree and sitemap files are there. To roll back, exchange the live word tree with that backup using the exchange function in release.py, restore its sitemap files and restore its live.json to the cache if present. Avoid simultaneous deployments.
6. GitHub deployment only updates tracked code. Rebuild the static pages explicitly after changing the dictionary or renderer.

## Source and editorial policy

The nine enabled digital editions credit The Sanskrit Library and Thomas Malten, copyright 2014, under [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Keep the site noncommercial, preserve individual credits and license links, and distribute adapted dictionary material under those terms. The renderer removes source markup and transliterates marked Sanskrit. Confirm the full edition header and any changes before adding another source. Historical interpretations are attributed to their dictionaries. References to other Sanskrit terms show co-occurrence in the entry, not synonymy.

Use only reviewed, authorized exports for Wisdom Library, 84000 and similar resources. The importer accepts normalized JSON arrays, JSONL objects, CSV rows, XML note elements with metadata attributes, or HTML article elements with data-prefixed metadata attributes. For XML and HTML the element contents supply the text. Provide the exact case-sensitive SLP1 key, tradition, text, credit, url (HTTPS), license and approved (true). Include required author, edition and entry locator in the credit and any required license URL in the license field. Check reuse rights, factual support, identity and attribution before approving each note. A shared spelling alone does not establish a philosophical association. The importer does not bypass access controls or infer approval from a public URL.

For a second, read-only rendering comparison, run `node --max-old-space-size=385 build-seo.js --check` after the build on the same UTC date. It compares all rendered files with the staging manifest. Verification separately hashes the on-disk files. The process intentionally checks the current known headword and URL counts. Review those checks if the source dictionary changes.

## Updating the theme and contextual lookup on an existing release

The generated HTML uses the shared fragment in `enrichment/lookup.html`. For
the initial rollout, run `python3 enrichment/release.py lookup` from the deployed
checkout, or dispatch Deploy to VPS on main with `publish_lookup` enabled.
This requires a verified live manifest, an unused staging directory and space
for a second copy of the word tree. It checks each live file against the
manifest, replaces the old inline style block with the shared stylesheet and a body class, keeps the sitemaps and content dates
unchanged, then uses the normal verification, publish and backup process.
Subsequent full builds already include the fragment.
