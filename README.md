# Fazza Phase 4 v2 — review copy
Start with phase4/START_HERE_AR.md. This review copy replaces student anonymous entry with email/password login (local demo accounts are temporary and distinct from Firebase accounts), removes student chat UI and new app chat endpoints, adds mutual phone consent and pickup-only options, and celebrates confirmed handoff. It preserves old database records and legacy anonymous account rules for compatibility. No Firebase deployment performed.

## Legacy Phase 3 documentation (historical; use v2 instructions above for current setup)
# Fazza | Firebase edition
Firebase web project fazza-49e54. Enable Anonymous Authentication. The Firestore additions in firebase/additions.txt belong inside the existing match /databases/{database}/documents block. Keep existing rules. firestore.rules combines the original local reference with these additions. Compare with deployed rules before any full replacement.

The hosted root tries Firebase first. Before the first successful connection it may visibly fall back to D1. Use ?db=firebase for strict Firestore verification and ?db=legacy for the separate old D1 records. No history migration. Anonymous identities are per browser profile. No server account keys are needed.

## Test
Use two browser profiles. A posts a charger request. B offers help. A accepts. Both exchange messages. B marks arrival. A confirms receipt. B earns 10 points and can confirm return. The direct-listing flow also supports photos and private conversations. No personal data should be used for testing.

For a friction test, wait 12 seconds on Meeting point. Press Continue three times without choosing. Open Activity and verify Firebase and the retrieved events. Inspect fzProfiles / UID / events in Firestore. Help requests use fzHelp and its messages subcollection. Listings use fzListings and fzLoans with private messages. Anonymous authentication is not university identity verification.

## Source
Node 24 and Bash. The bundled Firebase SDK is included. To change the Firebase adapter, npm install then npm run firebase-build. Run npm run build and npm run validate to embed assets, then npm test. The Firebase logic tests use a fixture, not an emulator. node local.mjs serves http://127.0.0.1:8765/?db=firebase for the online Firebase test. The local root without the query uses in-memory SQLite for legacy tests. The D1 binding remains necessary for the historical route. Existing data remains separate.

## Phase 4 (review copy)
Start with phase4/START_HERE_AR.md and phase4/HCI_NOTES.md. Run node local.mjs then visit http://127.0.0.1:8765/ or /dashboard.html. The legacy build script assumes a hosting manifest not present in the supplied ZIP; node scripts/embed.mjs refreshes the included local/legacy worker, and Firebase Hosting uses public directly. The Firebase adapter source and shipped bundle both contain the metric writer; if rebuilding later, use npm run firebase-build and then node scripts/embed.mjs.
