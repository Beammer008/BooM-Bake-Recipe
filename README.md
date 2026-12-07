# REBEL BAKER 10.4.4

See [docs/MASTER_SPECIFICATION.md](docs/MASTER_SPECIFICATION.md) for the complete product specification, architecture decisions, roadmap and implementation status.

## Available Modules (not all end-to-end verified)
- IndexedDB primary database, one-time localStorage migration, compatibility fallback, and preserved ingredient-photo storage.
- Full backup/restore with SHA-256 validation, record relationship checks, staged atomic IndexedDB replacement, rollback, legacy import and photo inclusion.
- Dual Storage folder guide for iCloud Drive and On My iPhone. iOS Files destinations must be selected by the user.
- PWA Service Worker caching and iPhone Add to Home Screen installation guide.
- Recipe scaling with scaled nutrition, dough/batter weight estimates and Baker's Percentage for bread.
- Category-aware approximate baking plans with preparation, rest/proof, baking, cooling and approximate total time.
- Multiple local timers, pause/resume/reset.
- Equipment/container dimensions, approximate volume, material, lid, optional purchase/warranty details, oven profiles and in-app warranty reminders.
- Stock purchase lots, optional expiry/purchase dates, storage, movements, configurable in-app expiry/low-stock thresholds, FEFO/FIFO ordering and planned-production shopping list.
- FEFO stock consumption during production, ingredient-lot traceability, actual lot-based ingredient cost, batch cost, revenue and realized gross profit.
- Baking Journal and photo-backed troubleshooting logs with possible-cause guidance.
- Recipe version snapshots, restore-to-editor and rule-based formula-change advisor.
- Ingredient-specific measurement state/density/spoon profiles and source-attributed nutrition data with per-batch/per-piece calculation.

## 10.4.4 Fixes
- Smart Import now honors the explicit Create choice and keeps unmatched items recipe-only when selected.
- Newly created Library items use canonical category IDs and bilingual name fields.
- Smart Import updates aliases only for ingredients explicitly linked to a Library record; skipped and recipe-only items do not mutate the Library.
- Ingredient-only Smart Import also queues recipe draft autosave.

## Cost and Platform Decision
- The current release remains a free, local-first PWA. No paid cloud server, subscription backend, or native-app conversion is required.
- Core recipes, ingredients, calculations, and records remain stored locally in the browser's IndexedDB, with a compatibility mirror and portable full backups.

## Important Limits
- PWA cannot freely create arbitrary Files folders. Create the matching folder tree in both iCloud Drive and On My iPhone, then save/move exported backups through iOS Files.
- iCloud Drive and On My iPhone are separate destinations; the app does not automatically mirror one into the other.
- iOS may suspend timers while the PWA is in the background. Timers are not guaranteed background alarms.
- Expiry and warranty alerts are currently in-app indicators, not scheduled iOS notifications.
- Nutrition values must be entered from verified labels/references. Missing data is not guessed.
- Container suitability and baking time/temperature remain estimates and need user testing.
- The Syntax Check and static regression checks pass. The mobile Playwright browser test passes for PWA loading, Ingredient Library purchase-field alignment, Recipe ingredient-row alignment, Smart Import recipe-only/Create behavior, canonical Butter/Egg/Peanut Butter mappings, key category IDs, Recipe save with stable ingredient IDs, reload persistence, and uncaught JavaScript errors. This is still not a full end-to-end feature test.
- Real iPhone Safari/PWA testing, offline behavior, and iOS Files backup/restore testing remain pending.
- Some advanced modules are present in source but remain incomplete or unverified, including arbitrary-webpage Smart Import, guided substitutions/formula adjustments, source-backed nutrition lookup, food-safety references, and full bakery sales/reporting.

REBEL BAKER 10.4.4 has been merged into `main`. GitHub Pages deployment completed successfully for the 10.4.4 source. Physical iPhone Safari/PWA and iOS Files checks are still pending.
