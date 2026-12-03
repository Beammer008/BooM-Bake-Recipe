# REBEL BAKER 10.3.9

Based on the V10.3.6 source files.

## Ingredient page
- Purchase fields: Price / Package Size / Unit.
- Ingredient Name uses the existing Ingredient Library suggestions.
- Ingredient Type recognizes Egg and Salt categories.
- Salt uses Seasonings.
- Brand remains a manual field and is never auto-filled.
- Ingredient Library is alphabetical and does not display aliases or Brand.
- Ingredient Save actions stay visible above the bottom navigation.
- Existing ingredient photos, aliases, conversion data, and recipe records are preserved.

## Smart Recipe Import
- Matches Ingredient Library names and stored aliases first.
- Supports Thai and English dictionary terms already present in the app.
- Matched ingredients do not show a selection dropdown.
- Only unmatched ingredients show Create / Skip.
- New records are created only after the user confirms replacement/import.
- Brand remains blank for newly created ingredients.

## Notes
- Nutrition calculations and advanced measurement conversion are not changed.
- Test on iPhone before replacing the currently deployed version.
- Keep all five files together.
