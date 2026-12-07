# REBEL BAKER 10.4.0

## Project Source of Truth
See [docs/MASTER_SPECIFICATION.md](docs/MASTER_SPECIFICATION.md) for the consolidated product requirements, architecture decisions, feature roadmap, development rules, and current implementation status.

## 10.4.0: Dual Storage & Backup Foundation
- IndexedDB is the authoritative local database for recipes and ingredients.
- Existing localStorage data is migrated into IndexedDB on first launch; localStorage remains a compatibility mirror/fallback.
- Existing ingredient photo storage in IndexedDB remains supported.
- Full-data JSON backups include recipes, ingredients, drafts, preferences, and hydrated photos.
- SHA-256 integrity verification is required before restoring new-format backups.
- Restore validates the data structure and requires explicit confirmation before replacing the current dataset.
- Older JSON backups remain importable with a legacy-format warning.
- Adds a Backup & Restore center and matching folder structure guide for iCloud Drive and On My iPhone.
- Adds Service Worker caching for the application shell.

## Dual Storage Notes
The live working database remains on-device in IndexedDB. The Files folders are used for backup, import, export, and restore. A PWA cannot freely create and manage arbitrary Files folders, so the user saves or moves the exported backup through iOS Files. iCloud Drive and On My iPhone are separate destinations and do not automatically synchronize with one another.

## Existing Recipe and Ingredient Features
- Recipe components/groups and Smart Recipe Import.
- Recipe instructions, notes, references, and drafts.
- Ingredient Library with Thai/English names, aliases, standard/custom categories, Brand, photos, and purchase data.
- Ingredient purchase price history and change remarks.
- Recipe costing, packaging/other costs, and per-piece cost.
- Measurement preferences and ingredient-specific conversion metadata.

## Validation Status
- JavaScript syntax: checked.
- Service Worker syntax: checked.
- Manifest JSON: checked.
- Playwright: pending workflow result.
- iPhone Safari, PWA installation, offline mode, and Files workflow: pending physical-device verification.

## Development Safety
- Do not merge or publish this feature branch until its automated and device tests are reviewed.
- Preserve all existing recipe, ingredient, photo, draft, and settings data.
- Do not label planned modules as implemented.
