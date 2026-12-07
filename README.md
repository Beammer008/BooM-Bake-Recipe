# REBEL BAKER 10.4.0

## Project Source of Truth
See [docs/MASTER_SPECIFICATION.md](docs/MASTER_SPECIFICATION.md) for the consolidated product requirements, architecture decisions, roadmap, and current implementation status.

## 10.4.0 Features
- IndexedDB primary database with one-time migration from existing localStorage records and a compatibility fallback.
- Ingredient photos preserved through the existing separate IndexedDB photo store.
- Full backup and restore with SHA-256 integrity verification, schema validation, confirmation, legacy import support, and photo inclusion.
- Dual Storage guide for matching iCloud Drive and On My iPhone folder structures.
- PWA Service Worker caching for the application shell.
- Recipe scaling (½, 1, 2, 3 and custom multipliers) and category-aware approximate baking plans with preparation, rest/proof, baking, cooling, and approximate total time.
- Equipment and container dimensions, approximate geometric volume, materials, lid, optional purchase/warranty data, and oven profiles.
- Stock purchase lots with optional dates, storage locations, stock movements, FEFO/FIFO display ordering, and FEFO ingredient-lot consumption linked to production batches.
- Baking Journal and production batch records with quantities, best-before/storage details, lot traceability, batch cost, revenue and realized gross profit.
- Ingredient-specific measurement-state, density and spoon-weight profiles; unsupported conversions are not guessed.
- Source-attributed ingredient nutrition values and recipe batch/per-piece calculations; incomplete data is explicitly marked.
- Recipe version snapshots and a rule-based formula change advisor.
- Expanded Playwright tests for core flows and new Bakery Studio modules.

## Dual Storage Notes
IndexedDB remains the live working database. Files folders are for backup, import, export, restore and user-managed organization. iOS PWA cannot freely create arbitrary Files folders, so exported backups must be saved or moved by the user through Files into both locations. iCloud Drive and On My iPhone do not automatically synchronize with one another.

## Validation
- JavaScript parser compilation: checked.
- Service Worker parser compilation: checked.
- Manifest JSON parsing: checked.
- Full Playwright run: awaiting GitHub Actions result.
- Physical iPhone Safari, offline, Files and large-backup restore tests: not yet verified.

## Release Safety
This feature branch is not merged into `main`; GitHub Pages production remains unchanged until automated and device testing is reviewed.
