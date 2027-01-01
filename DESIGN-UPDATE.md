# FAZZA — Original Figma alignment (26 December 2026)

This package updates the previous Offer Decisions Fix source with measurements extracted directly from the user-supplied Untitled.fig design (1,357 top-level frames, 390 × 844 reference). The underlying app remains dynamic, not a set of screenshots. Repeated Figma variants share functional templates.

- Original palette, header, brand mark, status-bar mock, and bottom navigation: Home left, Items center, My profile right.
- Catalog order: Pens & Pencils, Calculator, Charger, Power bank, Notebook, Umbrella. Item choice and then Pen/Pencil selection appear as overlays.
- Request form, board, filters, profile, request detail, pickup confirmation and sample-number screen follow original frame dimensions and styling.
- Profile photo can be changed; name cannot be edited. My requests groups requests, offers, and messages. No Activity or High contrast footer; accessibility stays available in its dedicated menu.
- The number input is for test data only: validates a sample format; does not transmit or save the entered number.
- Existing Firebase configuration, security rules, and accept/decline fix are retained. Actual records determine visible data. No fake names, messages or requests are inserted.
- Existing direct listing functions remain reachable from the catalog / offers. These and the profile photo editor include functional controls beyond the supplied prototype.
- Responsive layout adapts to screen sizes, larger text and content. The 9:41 bar is decorative as in the design. The native OS emoji can differ. Not every individual Figma variant was independently visually checked.
- Only the hosting package changed; no remote deployment or database modification was performed.

## Preview deployment
Extract ZIP. Open CMD in the FAZZA subfolder and run:
    firebase hosting:channel:deploy fazza-review --project fazza-49e54 --expires 1d
Use the resulting Channel URL. Press Ctrl+F5 if the old design appears. This updates the temporary preview, not the live hosting channel. Existing Firestore rules are unchanged in this revision. Test using designated test accounts and sample information.

## Local verification
npm run firebase-build
npm run build
npm test
npm run validate

The above completed successfully, including local/in-memory offer acceptance and decline, request creation, transitions, chat authorization, pickup and return. Live Firebase and visual browser testing were not performed because a browser executable is not available in this environment. The ZIP contains prebuilt public assets for Firebase Hosting and the source; dependencies are not included.

## Track screen correction
The My requests screen now uses only Active / Completed / Cancelled, original-width status tabs and a full-width request card with the badge below the item details. The New request button is the only bottom content action. Other offer and message functions remain accessible through Items → Browse offered items, and the direct listing requests route remains there as well. No Firebase rule changes. 

## Sample number inside chat
Confirming the sample number in the chat's Number dialog validates the test format locally, closes the dialog, and shows a truthful confirmation. It makes no Firestore message request and does not store or transmit the entered number. Existing offer and chat permissions are unchanged. This fixes the demo-only action without weakening the database rules; real chat permission errors are separate.

## Chat Figma alignment
Use original Talk0110-, Talk0110-Share and Talk0110-Shared frame dimensions: blue request summary, rounded chat bubbles, two rows of rounded quick actions, composer and centered number modal. Real chat messages are displayed as received, not prefilled with fictitious replies. The heading uses the actual participant role because display names are not available from the request records. The sample share displays a clearly marked masked demonstration bubble locally, without any real number or network write. Live chat still requires the corresponding deployed Firestore message rules.

## Score & badge Figma alignment (v24)
- Matched the supplied original Score, Score50, Score100, Score150 and Thanks50/100/150 frames: 350 × 260 score card, original badge colors, progress bar, native medal emoji, gold rings, original sparkle asset and confetti decorations.
- Exact level-specific English copy and award messages are used. The My score screen keeps My profile selected and newly unlocked badge screens highlight Home, like the prototype.
- Points remain calculated from genuine confirmed pickups; 10 points per completed help request, with Bronze at 50, Silver at 100 and Gold at 150. No demo points or fake requests are inserted.
- Versioned app module/CSS URLs and revised service-worker update policy reduce mixed cached releases. Extract and publish this ZIP to a new preview channel for a clean first test:
    firebase hosting:channel:deploy fazza-score-final --project fazza-49e54 --expires 7d
- Tested all four score variants and three badge transitions using fixture data with `node scripts/verify-score.mjs`, and existing local Firebase/worker service tests. Figma measurements/text were checked against the supplied original .fig. The authenticated deployed mobile UI still requires visual confirmation after publishing. Native emoji artwork depends on the operating system.
- Hosting only: no change to the Firebase rules or real user data.

## Authenticated preview QA and tracking recovery (v25)
- Live preview tested with two newly created fictional accounts (QA Student, QA Helper): registration, returning sign-in, profile, items, Pen/Pencil selection, creating a request, submitting and accepting an offer, sending a text message, and displaying the sample-number modal and masked local confirmation worked.
- Live preview showed an older score message at 0 points and the helper could not reopen an accepted offer after signing out and back in. The latter occurred because the Figma-aligned My requests view filtered solely for owner records.
- v25 merges the current user's own requests and assigned offers into the same Active / Completed / Cancelled list, retaining the original single tab row and request cards. The helper can reopen their accepted record from their profile; unrelated users' requests are excluded. The current Firebase backend already returns the assigned records; no rules or database migrations are needed.
- The corrected score templates from v24 are included. `node scripts/verify-tracking.mjs`, `node scripts/verify-score.mjs`, `npm test`, `npm run build`, and `npm run validate` passed. v25 has not yet been published or tested against live Firebase; publish it before verifying the helper flow live.
- Deploy command (new preview channel):
    firebase hosting:channel:deploy fazza-qa-final --project fazza-49e54 --expires 7d
- Test accounts and one accepted test request were created in the configured live Firebase project. No existing user records or remote rules were edited. Do not use real phone numbers in testing.

## Adaptive validation and return feedback (v26)
- Restores repeated-error tracking in the Figma-aligned meeting/edit form. The first invalid submission records `invalid=1`, subsequent attempts record `repeated error` with their count, and the third invalid submission enables high contrast (if off) and records `auto contrast=1`. The counter is scoped to the current screen; manually turning contrast off is respected for that attempt.
- When the server acknowledges a return, the helper screen immediately shows Returned, preserving the confirmed revision even if a delayed feed contains the earlier On loan state.
- Tests: `node scripts/verify-adaptive.mjs` verifies adaptive event sequence, one-time automatic activation, navigation reset, and acknowledgement/stale snapshot handling. Tracking, score, service and artifact validation pass.
- This source update must be deployed to the Firebase hosting preview for fresh hosted UI and Firestore telemetry verification. The Firestore rules and schema are unchanged.

## v27 — 31 Dec 2026
- Meeting-point and edit-request forms now offer a non-blocking hint after 12 seconds with a required selection still missing. Changing a selection resets the timer; navigation, modal opening, and hiding the document stop it. Only one hesitation event is emitted per screen attempt. It uses the existing authenticated Firestore event writer (task: meeting or editFlow, kind: hesitation, value: 12).
- High-contrast validation text is bright yellow on black rather than dark plum on black.
- Versioned assets and service-worker cache updated. No Firestore rules changes required by this frontend change.
- Deploy the Firebase Hosting preview (same QA channel), then verify the hint and corresponding Firestore event in the published app.
- Local deterministic regression test: `node scripts/verify-hesitation.mjs` passes timing, single-event, reset, navigation cancellation, background-tab cancellation, and complete-form checks. `node scripts/verify-adaptive.mjs` also passes. These are simulated DOM/timer tests, not a hosted Firestore retest.
