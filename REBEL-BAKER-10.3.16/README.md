# REBEL BAKER 10.3.16
Base: REBEL-BAKER-10.3.15
## Bilingual Ingredient Library
- Thai and English names stored on one Ingredient ID.
- Translation suggestions use the existing ingredient dictionary.
- Unknown translations remain editable and are not invented.
- Brand remains optional and manually entered.
- Price / Package Size / Unit are displayed in that order.
- Library list displays both languages.
- Library insertion order is preserved.
- Brand and Aliases are not shown in the list.
## Recipe Matching
- Recipe dropdown supports Thai and English names.
- Saved Alias terms are searchable.
- Recipe rows link to the stable Ingredient ID.
- Cost calculation runs after the ID is assigned.
- Smart Recipe matching checks both language fields and aliases.
- Generic Butter is not guessed automatically.
## Data Preservation
- Existing Ingredient IDs are preserved.
- Existing canonical names are preserved when editing.
- Existing recipes and ingredient links are retained.
- Existing photos, prices, package sizes and units are retained.
- Density, tsp reference values and custom types are retained.
- Existing local storage keys are unchanged.
## Files
- index.html
- app.js
- styles.css
- manifest.json
- README.md
## Validation
- JavaScript syntax check.
- Manifest JSON check.
- Duplicate HTML ID check.
- Required bilingual field check.
- Runtime behavior still requires manual iPhone testing.
