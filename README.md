# REBEL BAKER 10.3.24

## Recipe Editor
- Smart Recipe Import reads ingredient groups/components and keeps repeated ingredients in their original sections.
- Import extracts detailed Method / Instructions, Notes, recipe title, yield, and Website / YouTube links when present.
- Recipe Components remain editable and each component keeps its own ingredient rows.
- Recipe costing aggregates all component rows using stable Ingredient IDs and current Library purchase data.
- Recipe selector displays one language according to the selected display language and only offers Library ingredients with a complete purchase price and package size. A currently selected legacy/imported ingredient remains visible to prevent formula data loss.
- Recipe notes, instructions, links, components, and ingredient rows are retained in saved recipes and drafts.

## Ingredient Library
- Ingredients are grouped by Ingredient Type in collapsible sections to keep the list compact.
- Standard categories: Flour & Starch, Dairy, Sweeteners, Chocolate & Cocoa, Leavening Agents, Eggs, Nuts & Seeds, Flavorings, Seasonings, Others. Custom categories remain supported.
- Each ingredient can store a manual Remark.
- Missing purchase price / package size is visibly flagged in the Library.
- Purchase price changes preserve the previous package price, package size, unit, and known effective date in Price History; the current price update date is recorded.
- Thai / English names, aliases, Brand, photos, and existing ingredient IDs are preserved.

## Data & Validation
- Existing localStorage keys, recipe IDs, ingredient IDs, linked recipe ingredients, images, and legacy conversion values are preserved.
- JavaScript syntax, parser behavior, manifest JSON, and HTML structure are checked.
- Physical iPhone/Safari interaction still requires device verification.
