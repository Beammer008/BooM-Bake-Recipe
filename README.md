# REBEL BAKER 10.5.16

## 10.5.16 · Restore the established Recipe Smart Import review interface
- Restored the compact review layout with an inline, category-scoped Library search field for unmatched or uncertain ingredients.
- Automatic Library matches remain editable through the visible selector; matched rows do not show a redundant search field or an automatic-match banner.
- Kept uncertain ingredient choices limited to the detected category, with explicit recipe-only, add-to-Library and skip fallbacks.
- Preserved the current Thai/English parser, component headings, source-ordered Method content, and ingredient matching logic.
- Added mobile regression coverage for editable automatic matches, inline category search, category isolation and fallback choices.

Live app: https://beammer008.github.io/BooM-Bake-Recipe/

---

## 10.5.11 · Smart Import review search and ordered timeline
- Restored a compact, inline Library search for unmatched or uncertain ingredients. Search results are limited to the detected ingredient category.
- Automatic matches remain editable in the same review row; the original source wording remains visible beside the normalized ingredient.
- Classified “Master execution timeline” as Method content, retaining timeline headings and every step in source order rather than importing them as ingredients.
- Rebuilt Method output from source order while preserving inline Method directives, nested component headings, Assembly headings, Thai verb-first steps and English continuation/result sentences.
- Added mobile end-to-end coverage for “วิปปิ้งครีมตี” auto-matching to Whipping Cream, changing an automatic match, searching same-category alternatives, changing a manual choice, and preserving recipe-only unmatched rows.
- Smart Import parser, Library matching, mobile browser and iOS WebKit regression suites pass.

## 10.5.10 · Smart Import review recovery
- Restored the verified lossless parser sequence and compact review layout.
- Automatic Library matches remain editable. Manual alternatives are limited to the detected ingredient category.
- Added the Thai alias “วิปปิ้งครีมตี” → Whipping Cream.

Live app: https://beammer008.github.io/BooM-Bake-Recipe/

## 10.5.3 · Smart Import reliability
- Restored Thai action and duration sentences to Method instead of creating ingredient rows, including verb-first instructions and heating/resting durations.
- Preserved all 57 exact ingredient rows across the seven-layer THE EMERALD OF SIAM recipe, including unquantified Decoration ingredients.
- Added bilingual Library aliases for frozen Whipping Cream; Thai and English frozen variants resolve to the canonical Whipping Cream item.
- Regression coverage verifies exact ingredient preservation, method recovery, component headings, Library matching, PWA loading, mobile browser behavior and iOS WebKit scroll behavior.
- GitHub Actions Syntax Check and Playwright Smoke Test passed for the 10.5.3 commit. Physical iPhone Safari/PWA, offline behavior and iOS Files backup/restore remain pending.

## 10.4.20

## 10.4.20
- Ingredient matching restores an exact or unambiguous hidden default ingredient automatically, preserving its ID, original category, purchase data and recipe references.
- Hiding or restoring an ingredient preserves the scroll anchor across the full grouped Library, not only within its current category.
- Generic Butter / เนย resolves to Unsalted Butter; explicit Salted Butter / เนยเค็ม is a separate protected default ingredient.
- Added Coffee & Tea and Biscuits & Crackers categories. Espresso, Thai Tea, Matcha, Ladyfinger and cracker ingredients are classified in their ingredient families; Coffee Extract remains under Flavorings.
- Chocolate strength percentages remain part of ingredient identity. Dark Chocolate 60% no longer silently matches generic Dark Chocolate.

## 10.4.12
- Added multi-component Smart Import parsing and external-recipe regression coverage.
- Preserved original pasted recipe text in saved recipes and displayed component method headings clearly.
- Stabilized Ingredient Library scrolling during focus changes, category disclosure and hide/restore actions.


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

## 10.4.7 Fixes
- Recipe costing now lists every ingredient with missing purchase price or package size, even before its usage quantity is entered. Batch, per-piece, profit and margin totals remain pending until purchase data is complete.
- Ingredients without purchase details remain selectable in recipes, and affected rows are highlighted with a clear list of the missing fields.
- Ingredient Library category counts and incomplete-purchase indicators use aligned summary columns.
- Built-in ingredients can be edited and hidden/restored, but cannot be deleted. Edits preserve the protected system ID and retain the selected category after saving and reload.
- Hidden built-in ingredients remain eligible for exact or unambiguous canonical matching. A confident match restores the existing record to its original category and preserves its ID and purchase data; ambiguous matches are not auto-restored.
- Expanded mobile regression coverage for missing purchase details before quantity entry, hidden matching, and protected default category persistence.

## 10.4.5 Improvements
- Added side-by-side comparison of a saved recipe version against the current saved recipe, including ingredients, quantities, costs, method, production details, notes and source links; the two columns remain horizontally scrollable on iPhone.
- Expanded mobile browser regression coverage for new/edit recipe drafts, version snapshots and change notes, confirmed recipe deletion with preserved history, full backup export, checksum tamper rejection without data mutation, valid restore, FEFO lot allocation, lot-based batch costing, and shortage protection.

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
- The Syntax Check and mobile Playwright browser regression suite pass for PWA loading, Ingredient Library and Recipe mobile layouts, Smart Import choices and canonical mappings, recipe save/reload, draft autosave/resume, version snapshots/comparison, deletion with history preservation, full backup export, SHA-256 tamper rejection without mutation, valid backup restore, FEFO expiry-first lot consumption, actual lot-based batch costing, shortage protection, and uncaught JavaScript errors. This remains a focused browser regression suite, not full physical-device validation.
- Real iPhone Safari/PWA testing, offline behavior, and iOS Files backup/restore testing remain pending.
- Some advanced modules are present in source but remain incomplete or unverified, including arbitrary-webpage Smart Import, guided substitutions/formula adjustments, source-backed nutrition lookup, food-safety references, and full bakery sales/reporting.

REBEL BAKER 10.4.7 has been merged into `main`. GitHub Actions Syntax Check passed on the merge commit, and the mobile Playwright regression suite passed on the latest pull-request head. Physical iPhone Safari/PWA, offline behavior, live Pages availability, and iOS Files backup/restore checks remain pending.


## 10.4.9
- Hiding and restoring default ingredients preserves the user's list position; SHOW returns to the normal Library view.
- Saving purchase details from a Recipe missing-data shortcut returns to the same in-progress recipe.
- Removed duplicate purchase-data warning lines beneath the clickable missing-data checklist.


## 10.4.10
- Egg purchase units can be counted in pieces while recipe usage is entered in grams, using an estimated 55 g edible egg per Thai No. 2 egg. Actual weighed egg contents take precedence.
- Recipe editor shows approximate ingredient batch weight, notes units that cannot be converted, and excludes moisture loss during baking.
- Added ½×, 1×, 2× and 3× recipe scaling. Ingredient quantities, batch-mode extra quantities and yield scale together; per-piece extras remain unchanged.
- Restoring a hidden default ingredient keeps the hidden-items view open and preserves the nearby list position, allowing multiple items to be restored before returning to the normal Ingredient Library list.


## 10.4.11
- Ingredient Library remembers its previous scroll position when the user leaves and reopens the page; rendering and returning to the page restore the same working area.
- Recipe scaling preset controls are compact numeric values without an × suffix. Added a custom multiplier field for any positive amount, including 10× or larger.
- Recipe ingredient quantity and unit fields use bold text for improved readability.
