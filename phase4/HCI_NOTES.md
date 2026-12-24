# Phase 4 implementation and evidence notes

| AI audit finding | Implemented response | Evidence to capture |
|---|---|---|
| No explicit meeting card selection before review | Pressed state with checkmark, contrasting border, status text; Continue advances only after a choice; missing-selection guidance retained | Meeting point after selection; error without selection |
| Similar requests are hard to distinguish | Visible status badge, time/date and location; missing timestamp marked unavailable | My requests after posting two requests |
| Required fields not clearly identified | Required marks, field-specific inline error, focus and aria-invalid | Offer an item and invalid submit |
| Helper cannot tell how many classmates need items (additional user feedback) | Dynamic open-request count on Home and Browse requests; excludes own requests | Home and Browse requests with second browser's test requests |

Phase 3 report p. 7 documents a 12-second hesitation, repeated errors and automatic high contrast at meeting selection. Improvements give clearer instructions while retaining adaptation. Phase 3 p. 6 explicitly says its verification is functional, not a formal usability study or security audit. Do not claim users independently reported all AI findings, or that the new UI reduced measured time/errors without a repeat human test.

## Dashboard metrics
- Labeled mock dataset vs authorized live Firebase (fzUxMetrics), 30-day window, latest 5,000 events maximum; refresh 15 s.
- Completion: successful posting/editing of help request or publishing a listing / resolved workflow attempts. Unresolved excluded; started/resolved counts visible. Not loan fulfillment.
- Time: seconds between workflow entry and successful write, mean across completions, including pauses.
- Drop-off: explicit in-app abandonment on last tracked screen / screen visits. Closing browser or crash is not counted.
- Repeated errors, hesitation, manual and automatic contrast enabled: counts within tracked workflows. Adaptation is rule-based, not trained ML.
- Sentiment: optional positive/neutral/negative rating (not NLP). SUS: mean of submitted 10-item scores across live window.
- No mock results in live mode. Empty data as unavailable; zeros are received event counts.
- Dashboard only reads purpose-limited opt-in analytics; no private messages, profiles, listings or legacy events.

## Security and limitations
- New collection fzUxMetrics: anonymous create with allowlisted fields/types/values; reads require password-provider auth and existing monitors/{uid} allowlist; client updates/deletes denied.
- Monitor ID token is in page memory, discarded when leaving live mode; no password or server secret stored in source.
- Existing request/listing rules unchanged. Anonymous auth is browser-based, not university affiliation verification; supplied rules permit anonymous users to read listings. Do not put sensitive details in them.
- Client analytics may be fabricated by anonymous clients; no anti-spam rate limit or independent verification of completion. App Check, tighter org authorization and retention policies are future hardening.
- Rules are inspected and text-checked, not emulator-executed or compared with current production. No remote writes, deployment or deletion performed.
- New analytics are consent-gated, but existing Phase 3 activity logging remains as previously implemented; review its consent requirements before wider use.

## v2 refinements requested by team
Email/password account entry, no in-app chat, optional mutual-consent phone exchange, public pickup and arrival/receipt buttons, and celebration after confirmed handoff. Login uses Firebase Auth on the online path; the local test server uses hashed test passwords and validated in-memory sessions. New phone documents are only accessible to matched active participants under mutual consent, expire from user view after receipt, and are never sent to monitoring. Existing records are not migrated or deleted. Firebase rules and SDK live behavior still require staging validation. Prior statements about anonymous student login apply to the previous version only.
