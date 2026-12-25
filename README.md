# health-apps

Four offline web apps for iPhone (open in Safari, then Share > Add to Home Screen):

- `inr/` INR Log. Entries are stored only on the device (IndexedDB); use Settings > Backup and restore.
- `atlas/` Reference atlas, encrypted (AES-GCM, key from passphrase via PBKDF2). This repository holds no readable personal data.
- `vitk/` Vitamin K Ledger: food vitamin K, warfarin and INR by day. Food databases are bundled (USDA FoodData Central, ANSES Ciqual 2025). Entries are stored only on the device; use History > Backup and restore.
- `planner/` Planner: household budget and retirement calculator. Contains no personal data; the user loads a private file, which is stored only on the device, encrypted (AES-GCM, key from password via PBKDF2). Bundles Chart.js 4.4.1 (MIT).
