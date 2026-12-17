# REBEL BAKER — Owner Product Specification & Handoff

**Document version:** 1.0  
**Prepared:** 2026-12-17  
**Repository:** [Beammer008/BooM-Bake-Recipe](https://github.com/Beammer008/BooM-Bake-Recipe)  
**Document status:** Consolidated owner requirements and project handoff; implementation claims must be verified against source code and tests.  
**Language:** Thai-first working specification with English technical labels.

> This document consolidates requirements and decisions previously given by the product owner. It is intended to be copied, reused, and handed to another developer or AI coding agent. It is not a claim that every listed module is already implemented or production-ready.

---

## 0. Quick links

| Resource | Link | What it is |
|---|---|---|
| GitHub repository | https://github.com/Beammer008/BooM-Bake-Recipe | Source repository |
| Live PWA | https://beammer008.github.io/BooM-Bake-Recipe/ | Published web app; availability and behavior must be checked when used |
| Current README | https://github.com/Beammer008/BooM-Bake-Recipe/blob/main/README.md | Release notes and current project overview |
| Previous master specification | https://github.com/Beammer008/BooM-Bake-Recipe/blob/main/docs/MASTER_SPECIFICATION.md | Earlier detailed specification, retained as historical project record |
| Current main commit | https://github.com/Beammer008/BooM-Bake-Recipe/commit/ce734c9825501bd726d098d9b33b0ef70c5ac024 | Main branch commit inspected for this handoff |
| Smart Import PR #67 | https://github.com/Beammer008/BooM-Bake-Recipe/pull/67 | Draft Smart Import workstream; not merged |
| PR #68 | https://github.com/Beammer008/BooM-Bake-Recipe/pull/68 | Draft execution-timeline regression workstream; stacked on #67 |
| PR #66 | https://github.com/Beammer008/BooM-Bake-Recipe/pull/66 | Isolated runtime-fix workstream; do not merge without required regression/device checks |
| GitHub Actions | https://github.com/Beammer008/BooM-Bake-Recipe/actions | Workflow and CI history |

**Important version note:** The README content inspected for this document has a 10.5.16 heading and release notes through later 10.5.x entries, while the main commit message is “Align visible-version smoke assertion with release 10.5.22”. The active Smart Import PR workstream is on a 10.5.23 feature branch. Do not assume these labels are interchangeable. Before coding, inspect the actual visible version, source constants, cache query strings, manifest and service-worker version. Do not increment the app version as part of documentation work.

---

## 1. Product vision

REBEL BAKER is a personal baking and bakery-management platform. It should grow from a reliable personal recipe notebook into a connected tool for recipe development, ingredient management, costing, nutrition, stock, equipment, production records and business reporting.

The product must be:

- **Useful in real baking work:** calculations and ingredient relationships must reflect real quantities, units and purchase data.
- **iPhone-first:** the primary experience is a responsive mobile interface that works comfortably on iPhone.
- **Thai and English capable:** Thai and English ingredient names, recipe content and interface labels must coexist.
- **Local-first and offline-aware:** core recipes, ingredients and calculations should not depend on a paid cloud backend.
- **Data-owner controlled:** the owner must be able to back up, export, restore and move their data.
- **Accurate and transparent:** distinguish exact calculations, reference-backed facts, estimates and user-tested outcomes.
- **Stable:** a change in one module must not break another module that already works.

### Product identity and platform direction

- Product name: **REBEL BAKER**
- Brand line previously used: **Bake Bold. Build Your Business.**
- Default currency: THB, with support for other currencies.
- Language: Thai and English.
- Visual direction: bold, modern REBEL BAKER identity. Do not default to a muted cream/brown palette as the primary identity.
- Current platform direction: free, local-first Progressive Web App (PWA), installed from Safari using Add to Home Screen.
- Do not require paid cloud hosting, subscriptions, a paid server backend or Apple Developer membership for the current PWA release.
- Do not convert the current release to a native iOS app. Preserve a future migration path without making it a current dependency.

---

## 2. Product principles and non-negotiable rules

1. Preserve existing working features and user data.
2. Do not silently change confirmed product decisions.
3. Do not silently overwrite original recipes, saved versions, ingredient records, IDs, photos, drafts or settings.
4. Never invent an ingredient price, package size, density, nutrition value, shelf life, food-safety date or source.
5. If reliable data is unavailable, show “not available” or ask for the missing value instead of guessing.
6. Keep source facts separate from calculations, estimates and developer assumptions.
7. A feature is not “done” merely because code was changed or a test fixture passed.
8. Do not claim real iPhone Safari/PWA validation unless it was performed on a physical iPhone.
9. Do not merge or publish a change without the owner’s explicit approval.
10. Make narrow, traceable changes. Do not rewrite unrelated pages or modules to fix one defect.
11. Before changing code, inspect the current branch, commit, app version, data schema, affected files and existing behavior.
12. Run relevant syntax, unit, regression, browser and device tests. Report exactly which tests ran and which did not.
13. If a test uses mock or seeded data, label it as such. Do not describe it as a test against the owner’s personal Library.
14. If a requirement is ambiguous or source evidence is missing, mark it pending; do not manufacture certainty.

### Required status vocabulary

Use these labels in documentation and reports:

- **Confirmed requirement** — explicitly requested or agreed by the owner.
- **Implemented** — code exists in the current branch/release.
- **Automated-tested** — a named automated test passed.
- **Device-tested** — tested on the named physical device/browser.
- **Planned** — agreed future capability not yet implemented.
- **Pending verification** — code or behavior exists but evidence is insufficient.
- **Not implemented** — no verified implementation.
- **Blocked** — cannot proceed without a stated dependency or decision.

Never combine “implemented”, “tested” and “production-ready” into one status.

---

## 3. Platform and data architecture

### 3.1 PWA and offline behavior

- Install from Safari using Add to Home Screen.
- Cache the application shell for offline launch.
- Core local records and calculations should work offline after the app has been loaded and cached.
- Online recipe retrieval, external web search, remote AI, image analysis and external services may require internet.
- Clearly explain iOS PWA limitations.
- Do not claim unrestricted access to iOS Files or native-app behavior.
- Service-worker updates and cache invalidation must be versioned and tested.

### 3.2 Primary database

- **IndexedDB is the authoritative live database.**
- localStorage may remain as a compatibility mirror or small preference store; it must not become a competing source of truth.
- Migrate existing localStorage data without losing recipes, ingredients, drafts, IDs, settings, relationships or images.
- Use stable IDs and explicit record relationships.
- Version database schemas and make migrations recoverable.
- Request persistent browser storage when supported, but do not promise iOS will always grant it.
- Preserve existing photo data and all linked references during migrations.

### 3.3 Dual Storage — owner decision

The owner selected both storage destinations:

1. iCloud Drive
2. On My iPhone

Create matching folder structures in both locations:

```text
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

Rules:

- IndexedDB remains the live working database.
- Files folders are for backup, import, export, restore and user-managed organization.
- Do not give arbitrary external files unrestricted direct access to the live database.
- Use iOS file pickers and user-authorized file operations.
- A PWA cannot freely create, browse or manage arbitrary Files folders.
- iCloud Drive and On My iPhone are separate destinations; the app does not automatically mirror one into the other.
- The owner must be able to save/export to either destination through the supported iOS file workflow.

### 3.4 Full backup and restore

A full portable backup must include all data required to reconstruct the app:

- Recipes, original recipes, recipe versions, drafts and source references.
- Ingredient Library, canonical IDs, aliases/dictionary, categories, measurement profiles and nutrition references.
- Purchase records, price history, stock lots, stock movements and traceability.
- Equipment, containers, oven profiles and user preferences.
- Baking Journal, production/batch records, attachments and photos.
- Settings, IDs, relationships, schema version, app version and timestamps.

Safety requirements:

1. Export one portable archive containing all required records and photos.
2. Include a checksum/integrity mechanism such as SHA-256.
3. Validate archive structure, schema, IDs, relationships and required assets before restore.
4. Show a restore preview or summary.
5. Restore through a staging/temporary area.
6. Do not overwrite or delete the existing database before validation and successful staging.
7. Use an atomic replacement strategy where possible.
8. Preserve a rollback path if restore fails or is interrupted.
9. Report success or failure truthfully.
10. Test corrupted/tampered backup rejection without changing current data.
11. Test valid restore and relationship integrity.
12. Test large-photo, low-storage and interrupted-write conditions before claiming full device readiness.

---

## 4. Main application modules

The intended product includes:

1. Dashboard
2. Recipe Library and Recipe Editor
3. Ingredient Library
4. Smart Recipe Import
5. Recipe Adjustment and Version History
6. Costing and Pricing
7. Nutrition
8. Recipe Scaling
9. Measurement Conversion
10. Dough and Batter Calculator
11. Stock and Inventory
12. Purchase Records and Price History
13. Production and Batch Tracking
14. Equipment and Container Library
15. Oven Profiles
16. Baking Planner
17. Timers
18. Baking Journal
19. Troubleshooting
20. Shopping List
21. Product and Batch Tracking
22. Reports
23. Backup and Restore
24. Settings

Not every module is confirmed as complete. See the status sections below and in the repository README.

---

## 5. Recipe Library and Recipe Editor

### 5.1 Recipe data

A recipe should support:

- Recipe name and category.
- Yield (number of pieces, servings or batch quantity).
- Main photo and optional additional photos.
- Ingredient rows and ingredient groups/components.
- Method/instructions, including headings and ordered steps.
- Notes.
- Reference website and YouTube links.
- Preparation time.
- Resting/proofing time, when applicable.
- Baking time.
- Cooling time.
- Approximate total time.
- Oven temperature and mode.
- Pan/container selection.
- Recipe status (for example, draft, tested or untested).
- Original source text when imported.

### 5.2 Ingredient row layout

- Each row contains ingredient selector/name, quantity and unit on the same row.
- Keep the row compact and usable on iPhone.
- Do not put per-row cost in the ingredient list.
- Show Cost Breakdown below the ingredient list.
- Ingredient choices are sorted alphabetically (A–Z), regardless of Library insertion order.
- Favorites may be considered above the alphabetical list in a future enhancement, but alphabetical order must remain within the list.
- Users can choose a Library ingredient or retain a recipe-only ingredient.
- A missing purchase price or package size must be visible and actionable; do not invent values.

### 5.3 Recipe editor layout and behavior

- Category and Yield should share one row on iPhone where practical.
- Keep Save easy to reach.
- Provide recipe deletion with confirmation.
- Preserve the current ingredient table and working layout when changing other parts of the page.
- Avoid unnecessary recovery popups when starting a new recipe.
- Autosave drafts when leaving the editor.
- Drafts must be clearly labelled and recoverable.

### 5.4 Multiple Drafts — confirmed owner requirement

- Creating a new recipe opens a blank recipe editor immediately.
- Support multiple drafts at the same time.
- Each draft belongs to its own recipe and must never be mixed with another draft.
- Display clear states: `DRAFT` and `UNSAVED CHANGES`.
- Reopening an existing recipe must recover the draft belonging to that exact recipe.
- Save or Delete must affect only the related draft/recipe.
- Do not clear unrelated drafts.
- Ingredient choices already made must remain editable; do not lock a selection permanently.
- Use stable recipe IDs/data IDs rather than relying on list position or array order.

### 5.5 Original recipe and versions

- Preserve the **Original Recipe** separately from **My Version** and later tested versions.
- Never silently overwrite the original.
- Record the changes and reason for each saved version.
- Mark versions as tested or untested.
- Compare a prior saved snapshot with the current saved recipe, including ingredients, quantities, costs, method, production details, notes and source links.
- Allow restoring a previous version into the editor without destroying version history.
- Preserve source attribution and reference links.
- A formula-change advisor may explain possible effects on flavour, moisture, structure, texture, spread and rise. It must distinguish calculations from baking recommendations and must not guarantee untested outcomes.

---

## 6. Ingredient Library

### 6.1 Core fields

Each canonical ingredient record should support:

- Ingredient name in Thai and English where available.
- Canonical Ingredient ID.
- Ingredient Type / Category.
- Brand (separate field).
- Purchase price.
- Package size.
- Purchase unit.
- Photo.
- Remarks.
- User-editable aliases.
- Measurement/density profile where verified.
- Nutrition data and its source where available.
- Purchase/price history.

### 6.2 Ingredient Type and Brand are separate

Example:

- Ingredient Type: Butter
- Brand: Anchor

Rules:

- Brand must remain a separate manual field.
- Do not merge Brand into Ingredient Type.
- Do not display Brand in the main Ingredient List.
- Support the same ingredient type from multiple brands and package sizes.
- Brand is relevant to the purchased product and cost, not a replacement for ingredient identity.

### 6.3 Form and list behavior

- Purchase fields should be presented as Price / Package Size / Unit in three aligned columns where practical.
- Ingredient list sorted alphabetically.
- Show a photo thumbnail and allow a larger preview.
- Show a default icon when no photo exists.
- Keep the main form compact; optional dictionary, measurement, nutrition and price-history details can be collapsed.
- Do not place translation/recognition diagnostics in the main ingredient form.
- Built-in system ingredients must preserve protected IDs; hiding/restoring must not break recipe references.
- Built-in ingredients may be edited or hidden/restored where allowed, but must not be deleted if they are protected defaults.

### 6.4 Standard categories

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

Users can create their own categories. Do not incorrectly classify Eggs or Seasonings under Others.

Additional category decisions recorded in the project:

- Coffee & Tea: Espresso, Thai Tea and Matcha.
- Biscuits & Crackers: Ladyfinger and crackers, including branded crackers such as Ritz.
- Coffee Extract remains under Flavorings & Extracts.
- Brand remains separate from category.

### 6.5 Canonical identity and protected matching decisions

- Generic Butter / เนย defaults to Unsalted Butter / เนยจืด.
- Explicit Salted Butter / เนยเค็ม is a separate canonical ingredient with its own purchase data.
- Chocolate type and cocoa percentage are identity-defining details. Dark Chocolate 60% must not silently match generic Dark Chocolate.
- Peanut Butter is a distinct ingredient, not Butter.
- Hiding a default ingredient changes visibility only; it remains searchable and matchable.
- An exact or unambiguous match to a hidden default may restore the same record in its original category/subcategory while preserving ID, aliases, purchase data and recipe links.
- Ambiguous matches require user choice.
- Hiding/restoring must preserve the user's current list position and expanded category state.

### 6.6 Ingredient dictionary and preparation states

- Support Thai/English canonical names and user-editable aliases.
- Map common synonyms to canonical ingredients.
- Do not create duplicate ingredient records for synonyms or preparation states.
- Keep preparation states separate from ingredient identity, such as sifted, softened, melted, warmed, cold, room temperature, separated egg white/yolk and packed.
- Require user confirmation before creating a missing Library ingredient.

---

## 7. Smart Recipe Import

### 7.1 Input and extraction

Accept pasted recipe text and supported recipe website sources. Extract, where present:

- Recipe title.
- Yield.
- Ingredient groups/components.
- Every ingredient row, including repeated and unquantified lines.
- Quantities and units.
- Method/instructions.
- Component and assembly headings.
- Notes.
- Production details and timings.
- Source URL/reference.

Preserve original source wording and source order for review.

### 7.2 Matching requirements

The owner defined six required outcomes:

1. Match Thai, English and alias ingredient names.
2. Understand ingredient names with modifiers/descriptors, not only short exact terms.
3. Prevent incorrect matching by ingredient type or brand.
4. Show selectable choices when a name is ambiguous.
5. Clearly report when an ingredient is not in the Library.
6. Validate Ingredient ID resolution against four specified external recipes.

Matching rules:

- Only auto-match when there is one sufficiently confident, unambiguous canonical match.
- If multiple candidates remain, show choices; do not silently select one.
- If no candidate exists, clearly show “not found in Library”.
- Allow recipe-only ingredients without creating a Library record.
- Ask for confirmation before creating a new Library record.
- Preserve original source text beside normalized/canonical ingredient details.
- Keep manual matching editable after automatic matching.
- Do not mutate aliases or Library records for skipped or recipe-only rows.
- Do not confuse ingredient rows with Method sentences, action verbs, durations or execution timelines.
- Preserve all component headings and source order.

### 7.3 Four required external recipe test cases

Use exactly these four recipe references for the owner-requested Ingredient ID test set:

1. **Paris-Brest Entremets — Julien Alvarez / Sosa**
2. **Bouche Entremet — Francisco Migoya / Cacao Barry**
3. **Amacuma Entremets — Valrhona**
4. **Vanilla & Praline Entremet — Treats Homemade**

Do not replace these with older or unrelated recipes. Specifically excluded test recipes:

- Honey Toffee Cake
- The Emerald of Siam 7-layer Entremet
- Thai Classic Soufflé

For each of the four accepted recipes, tests must verify:

- The source used is recorded and traceable.
- Extracted ingredient rows match the source, including repeated/unquantified rows where present.
- Every matched ingredient resolves to the intended canonical Library record.
- The resolved ID is the actual ID in the test Library, not a generic label or hard-coded expected string.
- Ambiguous and missing ingredients remain explicit and do not get false matches.
- Method, components and headings remain intact.
- No ingredient rows are lost, duplicated or reclassified as Method.
- The test report identifies whether the Library is a fixture, seeded test database or owner-provided real Library.

**Evidence limitation:** The recipe titles above are owner-approved test targets. Their exact source URLs and source text must be verified and recorded before claiming source-faithful acceptance. A manually typed fixture is not proof that the external source was faithfully imported.

### 7.4 Smart Import test integrity

A test that checks generic IDs such as `salt`, `water`, `milk` or `egg` is a parser/canonical mapping test, not proof of matching the owner's actual Ingredient Library IDs.

A test using a seeded or mock database is not a test against the owner's personal Library. Report the distinction explicitly.

---

## 8. Costing and Pricing

Calculate:

- Ingredient cost.
- Packaging cost.
- Other costs.
- Total batch cost.
- Cost per piece/serving.
- Selling price.
- Gross profit.
- Margin.

Rules:

- Ingredient cost is based on selected purchase data and, where applicable, actual stock-lot price.
- Keep packaging and other costs separate from ingredient costs.
- Show a clear Cost Breakdown before totals.
- Do not show per-row cost in the Recipe ingredient table.
- Updating an ingredient's purchase price must not silently change the recipe's selling price.
- Preserve purchase/price history: prior price, package size, unit, date and optional remark.
- If price or package size is missing, list the missing fields and keep affected totals pending.
- Never fabricate price or package size.
- Calculate cost per piece only when yield is known and valid.
- For production costing, use the actual lots consumed when stock-lot tracking is enabled.

---

## 9. Nutrition

- Calculate Calories (kcal) and relevant nutrition values such as protein, carbohydrates and fat.
- Show totals per batch and per serving/piece when yield is known.
- Recalculate when ingredient quantities, scaling or yield changes.
- Use reliable, traceable nutrition references, such as verified product labels or authoritative nutrition databases.
- Record the source and whether the value is calculated or estimated.
- Missing values must remain missing; do not guess.
- Nutrition is a planned/partially developed capability unless source-backed lookup and calculations are verified in the current release.

---

## 10. Recipe Scaling

- Provide ½×, 1×, 2× and 3× presets.
- Support any positive custom multiplier, including 10× or larger.
- Scale ingredient quantities, batch-mode extra quantities and yield.
- Per-piece extras remain unchanged when the existing costing model defines them that way.
- Recalculate costs, nutrition, dough/batter weight, portion weight and volume measures where reliable conversion data exists.
- Do not scale baking time proportionally. Baking time depends on pan size, batter depth, oven, tray count and heat distribution.
- Preserve the original saved formula; scaling is a calculated view or controlled variant, not a silent overwrite.

---

## 11. Measurement Conversion

Support, as appropriate:

- Weight: g, kg, oz, lb.
- Volume: ml, L, tsp, tbsp, cup.
- Temperature: °C, °F.
- Length: cm, inch.
- Metric and US cup standards.
- Decimal and fraction display.
- Ingredient-specific density and preparation/measurement states.

Rules:

- Weight is authoritative for baking when available.
- Do not use one universal conversion factor between weight and volume.
- Use ingredient-specific density and state (for example sifted flour, packed sugar, melted butter).
- Label density-based volume conversions as approximate.
- Distinguish exact unit conversion from density-based estimation.
- If reliable density/state data is unavailable, show unavailable instead of guessing.
- Support common text quantities such as decimals, fractions and expressions like “2 eggs”.
- Egg purchase/recipe conversion may use an explicitly labelled estimate only when the selected egg profile defines it; actual weighed contents take precedence.

---

## 12. Dough and Batter Calculator

- Calculate total dough/batter weight when ingredient quantities can be converted.
- Calculate portion count and portion weight.
- Support multiple pans/containers.
- Reverse-calculate from desired yield or portion weight.
- Show ingredients/units that cannot be converted rather than silently omitting them.
- Exclude baking moisture loss unless a measured or explicit model is provided.
- Baker’s Percentage applies to suitable bread/dough formulas, not universally to cakes.

---

## 13. Equipment and Containers

Users can record pans and containers they own.

- Shapes: Round, Square, Rectangular.
- Shape starts blank until selected.
- Round dimensions: diameter × height/depth.
- Square/rectangular dimensions: width × length × height.
- Optional material, lid, photo and notes.
- Equipment list and selection per recipe.
- Optional purchase date, warranty expiry, provider/store and serial number.

Estimate volume and suitability using more than volume alone: bake type, density, expansion and safe fill level matter. Mark suitability and capacity as approximate. Suggest scale-up/down only; never change the owner's formula without confirmation.

---

## 14. Oven Profiles

Support multiple ovens and record:

- Brand/model.
- Capacity.
- Heating modes.
- Top/bottom heat.
- Convection/fan.
- Rack position.
- Tray capacity.
- Actual temperature if measured.
- Which oven was used for a recipe or bake log.

Do not assume the oven's displayed temperature equals actual temperature unless measured.

---

## 15. Equipment Purchase and Warranty

Optional fields:

- Purchase date.
- Warranty expiration.
- Warranty provider/store.
- Serial number.

Existing equipment may leave these blank. Optional reminders (for example, 30/7 days before expiry) must be configurable. Current in-app reminders are not equivalent to scheduled iOS notifications.

---

## 16. Baking Planner

Show these stages only:

1. Preparation Time
2. Resting / Proofing Time (when applicable)
3. Baking Time
4. Cooling Time

Do not add Finishing Time.

- Mark all recommendations as Approximately / Estimated.
- Show ranges, doneness cues and cooling instructions (cool in pan or on a wire rack).
- Allow the owner to edit recommendations.
- Explain that oven power, size, heat distribution, rack position and pan material affect results.
- Do not present estimated baking times or temperatures as guaranteed.

---

## 17. Stock and Inventory

Keep four distinct concepts:

1. **Ingredient Library** — canonical ingredient definition.
2. **Purchase Records** — purchase transaction, brand, price, package size, date and seller.
3. **Stock Lots** — each received lot, quantity, remaining quantity, expiry and storage location.
4. **Stock Movements** — dated purchase-in, recipe usage, adjustment, waste, expired, return and other changes.

Requirements:

- Purchase date and expiry date are optional per lot.
- Different purchases of the same ingredient may have different expiry dates.
- FEFO (first-expiry-first-out) when expiry dates are known.
- FIFO (first-in-first-out) when expiry dates are not known.
- Configurable expiry alerts; suggested defaults 30/14/7 days.
- Configurable low-stock alerts.
- Storage locations: pantry, fridge, freezer, dry storage and custom.
- Use product-label storage guidance; never invent shelf life.
- Planned production can create a shopping list based on current stock.
- Recipe production consumes selected lots and preserves traceability.
- Shortage must be detected before deduction; never leave a partial or inconsistent stock deduction.

---

## 18. Production and Batch Tracking

Track:

- Production date.
- Recipe version used.
- Ingredient lots consumed.
- Quantity produced.
- Quantity sold.
- Waste/loss.
- Storage conditions.
- Best-before/consume-by information when supported by verified data.

Food-safety dates must be based on reliable references or user-verified data, never guessed. Lot-based ingredient cost should reflect the actual lots consumed.

---

## 19. Baking Journal and Troubleshooting

Record:

- Actual oven.
- Pan/container.
- Temperature.
- Baking time.
- Result.
- Photos.
- Notes.
- Next adjustments.

Troubleshooting symptoms may include sunken cake, dense bread, spread cookies, burnt top and pale bottom.

Suggestions are possible causes, not definitive diagnoses from a photo alone. Separate user-observed facts from hypotheses and recommended experiments.

---

## 20. Timers and Baking Knowledge

- Support multiple editable timers for resting, proofing, baking and cooling.
- Support pause/resume/reset.
- Explain why key steps matter (creaming, dough resting, preheating, sifting and cooling bread before slicing).
- iOS may suspend a PWA while it is in the background; do not promise guaranteed background alarms.
- Timers are not guaranteed native notifications.

---

## 21. Shopping List, Products and Reports

- Planned production can generate a shopping list using current stock and required recipe quantities.
- Keep ingredient requirement, available stock and shortage quantities distinct.
- Product/batch records should link to recipe version and production records.
- Future business reporting may include sales, orders, revenue, cost, gross profit and waste.
- Do not present a planned business module as complete until the full workflow and data relationships are verified.

---

## 22. Settings and user levels

Support:

- Thai/English.
- THB and other currencies.
- Metric/US units.
- Temperature and volume preferences.
- Custom categories.
- User ingredient dictionary and aliases.
- Storage preferences.
- Backup reminders.
- Optional Personal, Baker and Bakery Business usage levels without forcing every user to use every module.

---

## 23. User interface and interaction principles

- iPhone-first responsive layout.
- Clear typography and hierarchy.
- Avoid unnecessary scrolling and crowded forms.
- Keep frequently used controls easy to reach.
- Do not regress established Recipe or Ingredient Library layouts.
- Preserve scroll position and expanded category state where users return to a list.
- Show errors and missing information next to the relevant action.
- Do not use a hidden automatic choice where the owner needs to make a decision.
- Make automatic matches editable.
- Use compact inline search and selection where it avoids redundant panels.
- Keep the Recipe ingredient row as ingredient/name + quantity + unit on one row.
- Keep Category and Yield on one row where practical on iPhone.

---

## 24. Development, testing and release governance

### 24.1 Before a code change

1. Read the latest repository README and this specification.
2. Inspect the exact branch, commit and open PR state.
3. Confirm the actual app version from the UI, source constants, manifest and cache/service-worker files.
4. Inspect affected code and dependent modules.
5. Identify existing tests and known regressions.
6. State the intended scope internally before editing; do not widen scope without owner approval.
7. Preserve existing data structures and stable IDs.

### 24.2 Required validation, according to scope

- JavaScript syntax checks.
- Unit/parser tests.
- Ingredient Library matching regression.
- Recipe save/reload and multi-draft regression.
- Smart Import parser and matching tests.
- Full-recipe E2E.
- Mobile browser smoke tests.
- Regression tests for unaffected modules.
- Backup/restore integrity tests when data handling changes.
- Stock/lot/production tests when inventory behavior changes.
- iOS WebKit automation when available.
- Physical iPhone Safari/PWA tests before claiming real-device validation.
- Offline and iOS Files workflow tests before claiming offline/backup readiness.

### 24.3 Reporting requirements

When reporting a completed change, include:

- What changed.
- Exact files/areas changed.
- Branch and commit.
- Why the change was necessary.
- Which tests ran and their actual results.
- Which tests did not run.
- Whether tests used mocks/fixtures or actual Library data.
- Whether a physical iPhone was tested.
- Remaining known limitations.

Do not report every intermediate step if the owner requested a final-only report. Do not claim background work is continuing when no tool execution is occurring.

### 24.4 GitHub rules

- Keep changes in the agreed feature/documentation branch.
- Do not push code changes to `main` without explicit approval.
- Do not merge a PR without explicit approval.
- Do not create a new app version merely to disguise an unresolved defect.
- Do not change Recipe UI or Ingredient Library while working on Smart Import unless the owner explicitly approves that scope.
- Do not modify unrelated modules to make a test pass.
- Keep commits small, traceable and descriptive.
- Documentation-only changes must not change application source, version constants, data schema or runtime behavior.

---

## 25. Current project/repository handoff snapshot (2026-12-17)

This section records what was visible in the repository and the project context when this document was prepared. It is not a new code audit.

### Repository facts

- Repository: `Beammer008/BooM-Bake-Recipe`
- Main branch commit inspected: `ce734c9825501bd726d098d9b33b0ef70c5ac024`
- Main commit message: `Align visible-version smoke assertion with release 10.5.22`
- README heading inspected: `REBEL BAKER 10.5.16`
- README describes the current app as a local-first PWA and links to the live GitHub Pages app.
- The README lists IndexedDB, backup/restore, dual storage guidance, PWA caching, recipe scaling, nutrition-related profiles, equipment, stock, production, journal and recipe versions. It explicitly warns that not all modules are end-to-end verified.
- README says physical iPhone Safari/PWA, offline behavior and iOS Files backup/restore validation remain pending.

### Smart Import workstream context

- PR #67 is a Draft PR on branch `fix/smart-import-unified-parser-10.5.23`, targeting `main`; it is not merged.
- PR #68 is a Draft execution-timeline regression workstream stacked on #67.
- PR #66 is an isolated runtime-fix workstream; do not merge without browser/mobile/WebKit validation and Recipe/Ingredients regressions.
- The 10.5.23 workstream must not be treated as the main release version.
- Earlier CI runs associated with the PR #67 head included successful Smart Import and mobile-smoke workflows. A green CI run proves only the checks actually included in that workflow; it does not prove every owner requirement or personal Library data.

### Known test-evidence limitation to carry forward

A previously inspected Smart Import regression fixture used manually embedded source text and generic expected IDs (for example, canonical labels such as `salt`, `water`, `milk`, `egg`). That proves selected parser/canonical mapping behavior only. It does **not** prove that the four approved external recipes resolve to the owner's actual Ingredient Library record IDs.

A previously inspected E2E used Playwright Chromium with a mobile viewport and a seeded/test database. That is useful browser automation, but it is not a test against the owner's personal Library and is not physical iPhone Safari validation.

Do not describe either test as stronger evidence than it is.

### Cache/version consistency

The earlier inspection found HTML script query strings showing `v=10.5.22` while the repository README heading showed `10.5.16` and the active feature workstream used 10.5.23. This discrepancy must be checked against the current source before any release/version/cache changes. Do not assume the mismatch is still present without rechecking.

---

## 26. Known implementation and verification limits

The README lists many modules and automated checks, but also explicitly says not all end-to-end behavior is verified.

At the time of the repository README inspected for this document:

- Syntax and mobile Playwright regression suites were reported as passing for selected workflows.
- Automated coverage included selected Recipe/Ingredient layouts, Smart Import choices/mappings, recipe save/reload, draft autosave/resume, version snapshots/comparison, deletion/history, backup export, checksum tamper rejection, valid restore, FEFO lot allocation, lot-based batch costing, shortage protection and uncaught JavaScript errors.
- This is focused browser regression coverage, not complete physical-device validation.
- Real iPhone Safari/PWA testing remained pending.
- Offline behavior under real iOS conditions remained pending.
- Actual save/move to both iCloud Drive and On My iPhone remained pending.
- Large-photo, low-storage and interrupted restore conditions require validation.
- Some advanced areas remain incomplete or unverified: arbitrary webpage Smart Import, guided substitutions/formula adjustments, source-backed nutrition lookup, food-safety references and complete bakery sales/reporting.

Always recheck current README, source and Actions before reusing this status. Status can change after this document's preparation date.

---

## 27. Priority order for future work

This is a dependency-aware order, not permission to begin implementation. The owner must approve the work scope before code changes.

1. Protect existing data, IDs, drafts and stable Recipe/Ingredient behavior.
2. Establish accurate, repeatable tests that prove real ingredient identity and cross-module relationships.
3. Complete Smart Import matching and source fidelity without regressing Recipe UI or Ingredient Library.
4. Verify costing against purchase records and actual stock lots.
5. Verify backup/restore safety and iOS Files workflows.
6. Verify nutrition and measurement conversions using traceable sources.
7. Complete remaining equipment, planning, journal, production and reporting workflows.
8. Perform physical iPhone Safari/PWA and offline validation.

Do not restart completed work or replace the agreed scope with a new plan without first reviewing this document and the current repository state.

---

## 28. Approved reference recipes for Smart Import acceptance

The only four recipes in the owner-approved acceptance set are:

| Recipe | Chef / Source attribution | Required test role |
|---|---|---|
| Paris-Brest Entremets | Julien Alvarez / Sosa | External recipe import and actual Library ID resolution |
| Bouche Entremet | Francisco Migoya / Cacao Barry | External recipe import and actual Library ID resolution |
| Amacuma Entremets | Valrhona | External recipe import and actual Library ID resolution |
| Vanilla & Praline Entremet | Treats Homemade | External recipe import and actual Library ID resolution |

The source URLs were not available in the verified repository context when this document was prepared. Add the exact source URL, access date and captured source text/hash for each recipe before using the test as source-faithful acceptance evidence. Do not invent or substitute links.

---

## 29. Change log for this document

- **2026-12-17 — v1.0:** Consolidated owner requirements, architecture decisions, module specifications, Smart Import acceptance constraints, test integrity warnings, GitHub links and the known project handoff snapshot. Created as a separate document so the previous `docs/MASTER_SPECIFICATION.md` remains unchanged.

---

## 30. How to use this document with a developer or AI coding agent

Copy the following instruction together with this file:

> Read the entire REBEL BAKER Owner Product Specification & Handoff before making any change. Treat confirmed owner requirements and exclusions as binding. First inspect the current repository branch, commit, README, source version, relevant files and tests. Do not assume the implementation status in this document is still current; verify it. Do not change code, create a new version, merge, push to main or alter unrelated pages without explicit owner approval. Do not claim tests passed unless you ran them and can identify the exact workflow and result. Distinguish fixture tests from actual Library ID tests and browser automation from physical iPhone Safari testing. Preserve all existing data, stable IDs, drafts, photos, source links and working behavior. If evidence is missing, state that clearly instead of guessing.

---

**End of specification.**
