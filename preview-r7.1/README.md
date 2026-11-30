REBEL BAKER

A Smart Bakery Recipe & Cost Management App

REBEL BAKER is a mobile-first bakery application designed to help home bakers and bakery businesses organize recipes, manage ingredients, and calculate production costs.

1. Project Information

* Project: REBEL BAKER
* Version: Preview R7.1
* Platform: Mobile-first Web App / PWA
* Primary device: iPhone
* Currency: THB
* Initial storage: Local device storage
* Languages: Thai and English (English translation is not yet implemented)

2. Current Features

The current Preview R7.1 build includes:

* Dashboard with recipe and ingredient counts
* Ingredient Library
* Add and edit ingredients
* Recipe creation and editing
* Ingredient quantities and unit selection
* Recipe ingredient cost calculation
* Estimated cost per batch and per piece
* Packaging cost and other cost entries
* Batch-based and per-piece additional costs
* Optional ingredient density information for supported conversions
* Local data storage using browser localStorage

3. File Structure

preview-r7.1/
├── index.html
├── styles.css
├── app.js
├── manifest.json
└── README.md

4. Data Storage and Safety

The current build uses this localStorage key:

rebel_baker_new_v1

Important rules:

* Keep this storage separate from previous versions.
* Do not overwrite or delete R6.5 data.
* Do not introduce automatic data migration without testing.
* Backup and restore functionality must be implemented before the app is used for important business records.
* Any future data structure changes must consider existing user data.

5. Current Limitations

The following items are not yet complete or verified:

* Full Thai and English language switching
* Backup and restore
* Cross-device synchronization
* Complete unit conversion testing
* Nutrition calculation
* Recipe photo attachments
* Preparation time tracking
* Smart Recipe Import
* Voice and Text Journal
* AI-powered assistance
* Business management features

The current build has been inspected at code level but has not yet been fully tested on iPhone Safari or Scriptable.

6. Development Roadmap

Phase 1: Core Recipe Management

* Improve recipe creation and editing
* Improve ingredient management
* Verify all costing calculations
* Improve mobile usability
* Complete Thai and English support

Phase 2: Advanced Baking Tools

* More reliable unit conversions
* Optional density references
* Preparation time tracking
* Recipe photos
* Nutrition information with reliable reference data

Phase 3: Smart Features

* Smart Recipe Import
* Ingredient matching with the Ingredient Library
* Voice and Text Journal
* Speech-to-text
* AI-assisted organization with user review before saving

Phase 4: Bakery Business Management

* Product management
* Production planning
* Packaging and operating costs
* Sales and business reports
* Future business management tools

7. Project Development Rules

1. Preserve all existing user data.
2. Never modify or overwrite R6.5 data during development of this preview.
3. Keep new versions separate until migration is properly tested.
4. Do not remove agreed features without discussing the impact first.
5. Do not mark a feature as complete unless it has been tested.
6. Prioritize a simple, intuitive, mobile-first user experience.
7. Keep costing transparent and traceable to ingredient and additional costs.
8. Require user review and confirmation before saving AI-generated or imported information.
9. Design for personal bakers, general users, and future bakery businesses.
10. Maintain REBEL BAKER’s bold, modern visual identity.

8. Testing Checklist

Before declaring a version ready:

* [ ]	Open successfully on iPhone Safari
* [ ]	Add, edit, and delete an ingredient
* [ ]	Verify ingredient unit and purchase cost
* [ ]	Create and edit a recipe
* [ ]	Verify ingredient line costs
* [ ]	Verify total recipe cost
* [ ]	Verify cost per piece
* [ ]	Verify packaging and other costs
* [ ]	Test supported unit conversions
* [ ]	Refresh the app and verify data persistence
* [ ]	Verify previous version data remains untouched
* [ ]	Test backup and restore when implemented
* [ ]	Check mobile layout and usability

9. Release Notes

Preview R7.1

This is an early development preview. It is intended for feature development and testing, not yet for production or business-critical records.

Features and calculations must be verified before release.

⸻

REBEL BAKER
Bake Smart. Build Bold.
