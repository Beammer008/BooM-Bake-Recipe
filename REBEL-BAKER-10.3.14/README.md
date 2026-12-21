# REBEL BAKER 10.3.14

Base: REBEL BAKER 10.3.13 (actual GitHub source)

## Smart Recipe
- Thai / English dictionary recognition.
- Salted Butter and Unsalted Butter are separate terms.
- A single exact match is linked automatically.
- Multiple candidates require the user to confirm; the app does not guess.
- If there is no match, the user can create a new ingredient or skip it.
- A confirmed imported term is saved as an Alias for future matching.

## Ingredient Library
- Preserves the saved insertion order; no A-Z sorting.
- Recipe ingredient picker and ingredient suggestions preserve Library order.
- Brand starts blank when adding a new ingredient.
- Save / Cancel bar stays visible above the bottom navigation.
- Keyboard Done closes the keyboard and returns the view to the normal screen.
- Textarea Enter remains a newline.

## Data Preservation
- Existing Recipes, Ingredients, costing, photos, Custom Types, density and reference fields are retained.
- Existing local database structure and storage keys are not intentionally changed.

## Files
- index.html
- app.js
- styles.css
- manifest.json
- README.md

## Validation
- Builder checks all patch anchors before writing.
- JavaScript syntax is checked before saving.
- Manifest JSON is checked before saving.
- iPhone interaction and Smart Recipe import still require manual testing.
