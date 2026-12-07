# REBEL BAKER 10.4.0

## Dual Storage & Backup Foundation
- Adds a full-data JSON backup envelope with timestamp, schema version, app version, record counts, and SHA-256 integrity verification.
- Includes recipes, ingredient records, recipe drafts and app preferences stored under REBEL BAKER local keys.
- Includes ingredient photos loaded from the existing IndexedDB photo store and recipe photos embedded in recipe records.
- Restore validates the backup format and checksum before asking for confirmation.
- Legacy JSON backups remain importable with a clear warning that legacy files may not include IndexedDB photos or integrity metadata.
- Restore preserves existing data until validation and explicit confirmation; on an error, the prior in-memory database and app settings are restored.
- Adds a Dual Storage guide for matching iCloud Drive and On My iPhone folder structures.
- Adds a Service Worker for offline caching of the application shell.

## Important iOS PWA Limitation
The PWA cannot freely create or write to arbitrary Files folders. Exported backup files must be saved/moved by the user through the iOS Files interface into both storage locations. The two locations do not automatically synchronize with each other.

## Existing Application
- Continues from the 10.3.28 working branch and preserves existing Recipe and Ingredient Library behavior.
- Existing localStorage records and the separate IndexedDB ingredient-photo store are retained.
- Physical iPhone/Safari testing is still required before production use.
