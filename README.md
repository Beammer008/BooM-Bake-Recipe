# REBEL BAKER 10.4.0

See [docs/MASTER_SPECIFICATION.md](docs/MASTER_SPECIFICATION.md) for the complete product specification and implementation status.

## Current Feature Set
- IndexedDB primary database, one-time localStorage migration, compatibility fallback, and preserved ingredient-photo storage.
- Full backup/restore with SHA-256 validation, legacy import, and complete local record/photo export.
- Dual Storage guide for iCloud Drive and On My iPhone. Files exports must be saved to each destination by the user through iOS Files.
- Offline PWA shell caching.
- Recipe scaling with scaled nutrition and dough/batter ingredient weight estimates.
- Category-aware approximate baking plans with prep, rest/proof, bake, cooling and approximate total time.
- Multiple local baking timers.
- Equipment/container dimensions, approximate volume, material, lid, optional purchase/warranty details, and oven profiles.
- Stock purchase lots, optional expiry/purchase dates, storage, movements, FEFO/FIFO ordering, planned-production shopping list and FEFO consumption during batch production.
- Production-batch ingredient-lot traceability, quantity produced/sold, best-before/storage information, batch cost, revenue and realized gross profit.
- Baking Journal, recipe version snapshots, restore-to-editor and rule-based formula-change advice.
- Ingredient-specific measurement-state/density/spoon profiles and source-attributed nutrition data with per-batch/per-piece calculation.

## Important Limits
- PWA cannot freely create arbitrary Files folders; user saves/moves backup files into the matching iCloud Drive and On My iPhone folders.
- iOS may suspend timers while the PWA is in the background; timers are not a guaranteed background alarm.
- Nutrition values must be entered from verified labels/references. Missing data is not guessed.
- Container suitability and baking time/temperature remain estimates and need user testing.

## Validation
- JavaScript and Service Worker parser compilation: checked.
- Manifest JSON: checked.
- Expanded Playwright suite: added; full GitHub Actions result has not yet been returned.
- Physical iPhone Safari/PWA, offline, Files and large-backup restore testing: pending.

The 10.4.0 feature branch is not merged into `main`; production GitHub Pages remains unchanged until test review.
