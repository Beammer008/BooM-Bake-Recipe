# REBEL BAKER 10.3.19
Base: REBEL BAKER 10.3.18

## Ingredient Library
- Thai and English names remain on one stable Ingredient ID.
- Suggestions search saved Thai names, English names, aliases, and the built-in System Dictionary.
- Selecting a saved Library match can fill its corresponding Thai / English name.
- Brand is manual only and is never inferred or imported automatically.
- Price / Package Size / Unit remain equal-width purchase fields.
- Ingredient Type uses standard categories and expanded recognition for eggs and common seasonings.
- Custom categories can be added, renamed, and safely reassigned before deletion.
- Ingredient list is alphabetically sorted in the selected display language and shows only photo + primary name.
- Search includes Thai, English, and My Dictionary aliases.
- My Dictionary aliases are stored per ingredient in a collapsed form section.
- Ingredient photos migrate to IndexedDB; legacy localStorage photos remain as fallback until IndexedDB confirms the write.

## Data Preservation
- Existing Ingredient IDs, recipes, ingredient links, and recipe cost calculations are preserved.
- Existing Brand, purchase units, density, tsp weights, custom categories, and photos are retained.
- Existing localStorage keys are unchanged.
- Backup export includes hydrated ingredient photos.

## iPhone Keyboard
- Input suggestions are selectable while typing.
- Leaving an Ingredient input through keyboard Done requests Fit-to-Screen restoration.
- The page returns to the top after the keyboard closes.

## Scope kept unchanged
- Recipe Editor and cost calculation are not modified.
- Recipe-side unit integration remains deferred to the Recipe phase.
- Nutrition calculations remain deferred.
- Density / tsp reference fields remain hidden; existing values and conversion logic are preserved.

## Validation
- JavaScript syntax, manifest JSON, and HTML ID uniqueness checks.
- GitHub Playwright workflow must pass before this revision is considered CI-verified.
- Physical iPhone keyboard behavior still requires device verification.
