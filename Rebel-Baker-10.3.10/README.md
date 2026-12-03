# REBEL BAKER 10.3.6

Based on REBEL BAKER 10.3.5.

## Ingredient Library update
- Ingredient Type and Brand are separate fields.
- Standard ingredient categories are built in.
- Custom categories can be added, renamed and deleted.
- Ingredient photos are resized and stored with ingredient records.
- Ingredient photos can be opened in a larger view.
- Ingredient list does not display Brand.
- Existing recipe data and legacy conversion fields are preserved.
- Ingredient aliases are stored and can be used for future dictionary matching.

## Important
- Ingredient aliases are currently stored in the Ingredient Library.
- Full multilingual System Dictionary and advanced Smart Import matching are not yet implemented.
- Measurement-system conversion and nutrition calculations are not changed in this version.
- Export and keep all five files together in the same folder.


V10.3.6: Ingredient form refinement, silent Ingredient Type recognition, and alphabetical Ingredient Library. Brand remains a separate manual field and is never auto-filled.


## Ingredient form update in 10.3.6
- Ingredient Name and Brand share one row; Brand starts blank.
- Package Size, Unit, and Price use three equal-height columns.
- Ingredient Type is automatically selected from the ingredient name and remains editable.
- Custom Types are managed in a collapsed section.
- Aliases and Smart Recognition remain in the data/matching layer and are hidden from the main form and Ingredient List.
- Existing aliases and ingredient conversion data are preserved.


## V10.3.10 Ingredient workflow refinement

- Ingredient name suggestions use a separate, alphabetized Ingredient Library datalist.
- Purchase fields are ordered Price, Package Size, Unit.
- Ingredient Save controls remain visible while scrolling the Ingredient page.
- Smart Import matches Thai and English names through the built-in dictionary and saved aliases.
- A unique match is linked automatically; only unmatched or ambiguous items require a choice.
- Ambiguous matches offer only the matching Library records, not the entire Library.
- New Ingredient records are staged until import confirmation and repeated matches share one new record.
- Egg No. 2 is categorized as Eggs; Salt is categorized as Seasonings.
- Brand remains manual and blank for newly imported Ingredients.
- Existing recipe data, Library records, photos, aliases, and conversion fields are preserved.
