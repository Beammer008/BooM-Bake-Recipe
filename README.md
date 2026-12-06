# REBEL BAKER 10.3.17
Base: REBEL-BAKER-10.3.16
## Bilingual Ingredient Library
- Thai and English names are stored on one Ingredient ID.
- Translation suggestions use the existing ingredient dictionary.
- Unknown translations remain editable and are not invented.
- Brand remains optional and manually entered.
- Price / Package Size / Unit are displayed in that order.
- Original purchase-unit options are preserved.
- Library list displays both languages.
- Library insertion order is preserved.
- Brand and Aliases are not shown in the list.
## Recipe Matching
- Recipe dropdown supports Thai and English names.
- Saved Alias terms are searchable.
- Recipe rows link to the stable Ingredient ID.
- Cost calculation runs again after the ID is assigned.
- Smart Recipe checks both language fields and aliases.
- Existing Smart Import confirmation and alias-learning logic are retained.
- Generic Butter is not guessed automatically.
## Data Preservation
- Existing Ingredient IDs are preserved.
- Existing canonical names are preserved when editing.
- Existing recipes and ingredient links are retained.
- Existing photos are retained unless explicitly changed or cleared.
- Existing density and tsp values are retained when their controls are absent.
- Existing custom types are retained.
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
- Required field check.
- Runtime behavior still requires manual iPhone testing.
