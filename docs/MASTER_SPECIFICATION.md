# REBEL BAKER Master Specification
**Version:** 1.1 Draft  
**Updated:** 2026-12-07  
**Status:** Project source of truth, pending comparison with live source code and device testing.

This document consolidates the product requirements and decisions discussed with the owner. Confirmed decisions must not be silently changed. Planned features are not considered implemented until code and tests prove them. Unknown behavior must be labelled as pending.

## 1. Product vision
REBEL BAKER is an all-in-one bakery platform, starting with personal use and designed to expand to individual bakers and bakery businesses. It should be simple to use while retaining complete capabilities.

- Thai and English interface; THB default currency.
- Bold, modern REBEL BAKER identity, not muted cream/brown as the primary look.
- iPhone-first responsive experience.
- Offline-first; no paid cloud server as a core dependency.
- PWA installed from Safari Home Screen initially; preserve a path to a future native iOS app.
- Local data ownership, portability, recoverability, and no silent data loss.

## 2. Platform and data architecture

### 2.0 Cost decision and release direction
- Keep REBEL BAKER as a free, local-first PWA for the current release. Do not require paid hosting, subscriptions, or Apple Developer membership.
- Do not convert to a native iOS app as part of this release. Preserve a future migration path without making it a prerequisite.
- Treat offline browser storage and user-managed backups as the supported baseline; document iOS browser limits rather than claiming native capabilities.
### 2.1 PWA
- Install through Safari Add to Home Screen; no App Store distribution required for the PWA.
- Cache the application shell for offline use.
- Core calculations and local records should work offline.
- Online recipe retrieval, external web search, remote AI/image analysis, and external services may require internet.
- Clearly communicate iOS PWA limits; do not claim unrestricted Files access or native-app capabilities.

### 2.2 Primary local database
- IndexedDB is the authoritative live database.
- Existing localStorage data must be migrated without discarding recipes, ingredients, drafts, IDs, settings, or images.
- localStorage may remain a compatibility mirror or small preference store, not the source of truth.
- Use stable IDs and explicit relationships between records.
- Database migrations must be versioned and recoverable.
- Request persistent browser storage when supported, but do not promise iOS will always grant it.

### 2.3 Dual Storage
The user selected BOTH locations:
1. iCloud Drive
2. On My iPhone

Create matching folder structures in both locations:

```
REBEL BAKER/
├── 01_Backups/
├── 02_Recipes/
├── 03_Ingredients/
├── 04_Stock/
├── 05_Equipment/
├── 06_Photos/
├── 07_Baking_Journal/
├── 08_Exports_Reports/
├── 09_App_Data/
└── 10_Restore_Temp/
```

IndexedDB remains the live working database. Files folders are for backup, import, export, restore, and user-managed organization. A PWA must use iOS file pickers and user-authorized file operations; it cannot freely browse or manage arbitrary folders. iCloud Drive syncs according to the user's Apple account and plan. On My iPhone is local to that device. The two locations do not automatically synchronize with each other.

### 2.4 Backup and restore
A full backup must contain:
- Recipes, recipe versions, recipe drafts, and source references.
- Ingredient Library, aliases/dictionary, categories, measurement profiles, and nutrition references.
- Purchase records, stock lots, stock movements, and traceability.
- Equipment, oven profiles, and user preferences.
- Baking Journal, product/batch records, attachments, and photos.
- Settings, IDs, relationships, schema version, app version, and timestamps.

Requirements:
- One portable backup that contains all necessary data and photos.
- Integrity verification (checksum) before restore.
- Validate schema, IDs, relationships, and required assets.
- Preview what will be restored.
- Restore through a temporary/staging area.
- Never overwrite or delete the existing database until validation and restore succeed.
- Preserve a rollback path and report success/failure accurately.
- Support backup to both iCloud Drive and On My iPhone through iOS file workflows.
- Offer manual backup and optional reminders.

## 3. Main modules
Dashboard; Recipe Library; Ingredient Library; Smart Recipe Import; Recipe Adjustment and Version History; Costing and Pricing; Nutrition; Stock and Inventory; Purchase Records; Equipment Library; Oven Profiles; Baking Planner; Recipe Scaling; Baking Journal; Troubleshooting; Measurement Conversion; Shopping List; Product and Batch Tracking; Reports; Backup and Restore; Settings.

## 4. Recipe Library and editor
Recipe fields:
- Name, category, yield, photo, ingredients, components/groups, method/instructions, notes, reference website and YouTube links.
- Preparation, resting/proofing (when applicable), baking, and cooling times.
- Approximate total time, oven temperature/mode, pan/container, and recipe status.

Ingredient row layout must contain exactly the ingredient selector/name, quantity, and unit on the same row. No per-row cost. Cost breakdown appears below the ingredient list. Ingredient choices are alphabetically sorted. Users can select Library entries or type a recipe-only ingredient.

Recipe editor requirements:
- Category and yield on the same row where practical.
- Save action remains easy to reach.
- Delete recipe action.
- Autosave drafts when leaving the editor.
- No unnecessary draft-recovery popup when starting a new recipe.
- Drafts must be clearly labelled and recoverable.
- Keep packaging and other costs separate from ingredient costs.

Recipe versions:
- Preserve Original Recipe separately from My Version and later tested versions.
- Compare versions, record changes/reasons, and restore a prior version.
- Never silently overwrite the original.
- Mark tested vs untested and preserve source/reference information.

## 5. Recipe adjustment intelligence
When a user changes an ingredient or quantity:
- Compare the new formula with the original.
- Explain possible effects on flavour, moisture, structure, texture, and spread/rise.
- Suggest balancing adjustments with reasons.
- Distinguish mathematical calculations from baking recommendations.
- Do not guarantee outcomes that have not been tested.

## 6. Ingredient Library
Core fields:
- Ingredient name (Thai and English where available).
- Brand, separate from ingredient type.
- Purchase price, package size, purchase unit.
- Ingredient type/category, photo, remarks.
- Measurement/density profile and nutrition source where available.

Brand must remain manual and separate from Ingredient Type. Brand is not shown in the main ingredient list. Main form purchase fields should be Price / Package Size / Unit in three equal columns. Ingredient list sorted alphabetically, with photo thumbnail and larger preview; use a default icon when no photo exists.

Standard categories:
- Flours & Starch
- Dairy
- Sweeteners
- Chocolate & Cocoa
- Leavening Agents
- Eggs
- Nuts & Seeds
- Flavorings
- Seasonings
- Others

Support user-created categories. Ingredient classification should not incorrectly place Eggs or Seasonings under Others. Keep translation and recognition diagnostics out of the main form.

### Ingredient Dictionary
- Thai/English names and user-editable aliases.
- Match common synonyms to canonical ingredients.
- Smart import must use this dictionary to map foreign-language recipes.
- Do not create duplicate records for preparation states or synonyms.
- Require user confirmation before creating a missing Library ingredient.

### Preparation states
Store preparation instructions separately from the ingredient identity: sifted, softened, melted, warmed, cold, room temperature, separated egg white/yolk, packed, and similar states.

## 7. Smart Recipe Import
Accept pasted recipe text and supported website sources. Extract recipe title, yield, ingredient groups/components, quantities, units, method, notes, and source links when present.
- Match existing Library ingredients using canonical names and aliases.
- Keep original ingredient groups and repeated ingredient lines.
- Show only unmatched ingredients for Create or Skip decisions.
- Confirm before creating new Library records.
- Allow recipe-only ingredients without adding them to the Library.
- Preserve all extracted details for review before saving.
- Smart substitutions are available during import and later editing.

## 8. Costing and pricing
Calculate ingredient cost, packaging cost, other costs, total batch cost, cost per piece, selling price, gross profit, and margin.
- Ingredient costs are based on the selected purchase records/stock lot prices when available.
- Packaging and other costs remain separate.
- Show cost breakdown before totals.
- Do not show cost in each ingredient row.
- Updating ingredient purchase price must not automatically change recipe selling price.
- Preserve price history including previous price, package size, unit, date, and optional change remark.

## 9. Nutrition
Calculate kcal and relevant nutrition values per batch and per piece/serving when yield is known.
- Use reliable, traceable nutrition references.
- Never invent missing values.
- Recalculate when recipe quantity, scaling, or yield changes.
- Clearly state the source and whether the value is calculated or estimated.

## 10. Recipe scaling
Offer ½, 1, 2, and 3 recipe multipliers plus custom numeric multipliers.
Recalculate ingredient quantities, yield, costs, nutrition, dough/batter weight, portion weight, and volume measures.
Do not scale baking time proportionally. Baking time depends on pan size, batter depth, oven, tray count, and heat distribution.

## 11. Equipment and containers
Users can record the baking pans and containers they own.
- Shape options: Round, Square, Rectangular; shape starts blank until chosen.
- Round dimensions: diameter × height/depth.
- Square/rectangular dimensions: width × length × height.
- Optional material, lid, photo, and notes.
- Equipment list and equipment selection per recipe.

Estimate container volume and suitability for batter/dough. Consider bake type, density, expansion, and safe fill level, not volume alone. Offer scale-up/down suggestions but never change the user's recipe without confirmation. Mark fit and capacity outputs as approximate.

## 12. Oven profiles
Record brand/model, capacity, heating modes, top/bottom heat, convection/fan, rack position, tray capacity, and actual temperature if measured. Support multiple ovens and link the actual oven used to a recipe or bake log.

## 13. Equipment purchase and warranty
Optional fields: purchase date, warranty expiration, warranty provider/store, and serial number. Existing equipment may leave these blank. Optional local reminders (for example, 30/7 days before expiry) must be configurable.

## 14. Baking Planner
Show only these stages:
1. Preparation Time
2. Resting / Proofing Time (when applicable)
3. Baking Time
4. Cooling Time

Do not add Finishing Time. All time and temperature recommendations must be marked Approximately / Estimated. Show ranges, doneness cues, and cooling instructions (cool in pan or on a wire rack). User may edit recommendations. Explain that oven power, size, heat distribution, rack position, and pan material change results.

## 15. Measurement conversion
Support g/kg/oz/lb, ml/L, tsp/tbsp/cup, °C/°F, cm/inch, Metric and US cup standards.
- Convert weight and volume using ingredient-specific density, not one universal factor.
- Include preparation/measurement states (sifted flour, packed sugar, melted butter, etc.).
- Display decimal and fraction forms.
- Weight remains authoritative for baking.
- Density-based volume conversions are approximate and labelled accordingly.
- If reliable density/state data is unavailable, show unavailable instead of guessing.
- Exact unit conversions and density estimates must be labelled differently.

## 16. Stock and inventory
Keep four distinct concepts:
1. Ingredient Library: canonical ingredient definition.
2. Purchase Records: purchase transaction, brand, price, package size, date, seller.
3. Stock Lots: each received lot, quantity, remaining quantity, expiry, storage location.
4. Stock Movements: purchase in, recipe usage, adjustment, waste, expired, returns, and other dated changes.

Purchase date and expiration date are optional per lot. Different purchases of the same ingredient can have different expiration dates.
- FIFO/FEFO suggestions: FEFO when expiry dates are known; FIFO when they are not.
- Expiry reminders configurable (suggested defaults 30/14/7 days).
- Low-stock alerts.
- Storage locations: pantry, fridge, freezer, dry storage, and custom.
- Use product-label storage guidance; never invent shelf life.
- Planned production can generate a shopping list based on current stock.
- Recipe production consumes selected lots and preserves traceability.

## 17. Production and batch tracking
Track production date, recipe version, ingredient lots consumed, quantity produced, quantity sold, waste/loss, storage conditions, and best-before/consume-by information.
Food safety dates must be based on reliable references or user-verified data, not guessed.

## 18. Baking Journal and troubleshooting
Record actual oven, pan, temperature, baking time, result, photos, notes, and next adjustments.
Troubleshooting symptoms include sunken cake, dense bread, spread cookies, burnt top, and pale bottom. Suggestions are possible causes, not definitive diagnoses from a photo alone.

## 19. Dough and batter calculator
Calculate total dough/batter weight, portion count and weight, multiple pans, and reverse calculation from desired yield/portion. Baker's Percentage applies to suitable bread/dough formulas, not universally to cakes.

## 20. Timers and baking knowledge
Support multiple editable timers for resting, proofing, baking, and cooling. Explain why key steps matter, such as creaming, dough resting, preheating, sifting, and cooling bread before slicing.

## 21. Confidence and source labels
Use consistent labels:
- Calculated: mathematical result.
- Reference-based: backed by a cited source.
- Estimated: baking-principle recommendation.
- User-tested: confirmed by the user's actual test.

Never present an estimate as guaranteed.

## 22. Settings and user levels
Support Thai/English, THB and other currencies, metric/US units, temperature and volume preferences, custom categories, user dictionary, storage preferences, and backup reminders. Plan for Personal, Baker, and Bakery Business usage without forcing every user to use every module.

## 23. Development governance
- This document is the project requirements source of truth, alongside the actual source code and changelog.
- Before changing code, inspect the latest branch, base version, data schema, and affected files.
- Keep confirmed, planned, pending, implemented, and tested statuses distinct.
- Never claim a feature is complete or tested unless verified.
- Preserve existing records, IDs, links, photos, drafts, and settings.
- Record base version, changes, reason, impact, validation, and test status for each release.
- Do not merge or publish without explicit approval.
- The owner works primarily through Scriptable on iPhone; GitHub is used for source review and project history.
- Deliver complete, checked work rather than unverified fragments.

## 24. Current implementation status: 10.4.0 draft

Implemented in the current feature branch:
- IndexedDB primary database foundation with one-time migration from the existing localStorage database and compatibility fallback.
- Existing separate IndexedDB ingredient-photo storage remains supported; migration waits for photo hydration.
- Full-data JSON backup envelope with SHA-256 integrity check.
- Restore validation, explicit confirmation, legacy JSON import support, and app settings/draft inclusion.
- Backup center and matching Dual Storage folder guide for iCloud Drive and On My iPhone.
- Service Worker for offline application-shell caching.
- Recipe scaling preview (½, 1, 2, 3, custom), including scaled nutrition and approximate dough/batter ingredient weight, with no proportional bake-time scaling.
- Baking Plan records with editable preparation, rest/proof, baking, cooling, approximate temperature, cooling method, oven and pan selections.
- Equipment and container records with dimensions, geometric volume estimate, material, lid, optional purchase and warranty details, plus configurable in-app warranty expiry reminders.
- Oven profiles with capacity, heating mode, fan, rack position, tray capacity and measured temperature.
- Stock lots with optional purchase/expiry dates, storage location, stock movements, purchase records, configurable in-app expiry/low-stock thresholds, FEFO/FIFO ordering, automatic FEFO stock consumption with production-batch lot traceability, and planned-production shopping list.
- Baking Journal for actual bake temperature/time, oven, pan, quantity, result and notes; multiple local timers with pause/resume/reset; troubleshooting symptom guidance with compressed photo-backed records.
- Production batch records with quantity produced/sold, best-before date, storage condition, consumed lot links, batch cost, revenue and realized gross-profit calculation.
- Ingredient-specific density/spoon-weight conversion when data exists, including the recorded measurement state; unsupported conversions are not guessed.
- Ingredient nutrition data fields with source attribution and recipe-level calculated batch/per-piece nutrition, clearly marked incomplete if source data is missing.
- Automatic snapshots of previous recipe versions on edit-save, with change notes, load/restore-to-editor support, and a rule-based ingredient-change advisor.
- Playwright coverage updated for IndexedDB seeding, editable ingredient entry, and full backup export.
- Master Specification maintained as the requirements source of truth.

Not yet verified:
- Full Playwright workflow result for PR #13. The workflow file includes functional assertions for backup tamper rejection, nutrition, version restore, timers, shopping list, equipment, stock and batch traceability.
- Real iPhone Safari/PWA offline behavior and service-worker update behavior.
- Actual Files save/move workflow to both iCloud Drive and On My iPhone.
- Restore under low-storage, interrupted-write, and large-photo conditions.
- Cross-checking all newly added UI modules end-to-end on iPhone Safari.

Still planned or incomplete:
- Fully automated ingredient-lot consumption by recipe production with FEFO traceability.
- Rich ingredient role/substitution knowledge and guided numeric recipe adjustment.
- Full side-by-side recipe version comparison interface (prior versions can be loaded into the editor for review and save).
- Source-backed nutrition database integration; current nutrition values must be entered from verified product labels or sources.
- Native/local OS notification scheduling for expiry and warranty reminders (current build shows configurable in-app alerts only).
- Complete Smart Recipe Import from arbitrary recipe webpages and full extraction of method, timing, pan and nutrition.
- Food safety / shelf-life reference integration and verified best-before guidance.
- Complete bakery business sales, orders, reports and profit dashboards.

Current source branch: `main`  
Release source version: 10.4.1  
PR #15 delivered the app changes and is merged. PR #16 added CI syntax checks; PR #17 updated release documentation. Public Pages propagation and physical iPhone validation remain unconfirmed.
