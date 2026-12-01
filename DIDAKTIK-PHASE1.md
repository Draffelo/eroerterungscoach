# Didaktikpaket – Phase 1 (Version 1.6 Test)
## Scope
Admin-only isolated pilot for EX017 and EX018, typed text only. Existing 14 days, existing handwriting modes, student accounts, legacy points and stars remain unchanged. No regular student slot is replaced. No new pass threshold. Pilot stars are computed from any stored valid attempt >=90 points, at most one per pilot exercise. No independent competency claim after expert exposure.
## Deployment
1. Keep main unchanged until the operator explicitly approves the pilot release.
2. Execute the privately delivered didaktik_phase1_d1.sql in the existing D1 console. It contains additive tables plus the private version 1.0 package. Do not commit the seed or its reference data to the public repository. Existing tables are not modified; repeat execution is idempotent. Verify with SELECT version,length(payload_json) FROM coach_didactic_packages; do not select payload on a shared screenshot.
3. Review branch didactics-phase1, run node --test tests/paragraph.test.mjs with Node 22+ if available. Merge/deploy only after the seed exists. Existing worker settings and secrets stay unchanged.
4. Sign in as administrator and open Argument-Werkstatt · Test. Try both exercises, then all seven reference cases using the calibration buttons. The existing limit is 6 requests/minute per account; avoid rapid requests. Export calibration protocol. Review total bands, individual criterion differences and actual diagnosis. Model calls use the existing server-side model policy.
5. Check on a phone and tablet, try a revision and expert exposure; reopen the task and verify history and max one test star. Verify that students have no pilot button and that direct pilot requests return 403. Do not release to students until these checks pass.
## Code
- backend/paragraph.js: immutable per-slot snapshot, structured output validation, server total, revision, cached expert, calibration.
- backend/worker.js: authenticated routing, existing model policy.
- backend/migrations/0002_paragraph_pilot.sql: three additive tables.
- index.html, pilot.js, pilot.css: isolated dialog using the existing dashboard design.
- tests/paragraph.test.mjs: synthetic unit tests, no private reference answers.
## Boundaries
No live OpenAI calibration or deployed browser tests have been performed. Reference scoring is editorial, not teacher-validated. Private didactic data stored in D1, not in this public branch; version 1.0 pinned for the pilot. New package versions and student slot assignment can be added in later phases. The pilot stores attempts, not unsent drafts; its admin data are separate from regular reset/export paths. Existing legacy state endpoint still accepts client-side scoring; pilot does not use it. Expert exposure is recorded before the server returns the expert, but outside help is not measurable. Language annotations are shown inline only for uniquely identifiable nonoverlapping quotes; all language corrections remain visible in the list. Typed text pilot only; OCR, Apple Pencil and adaptive curriculum are deferred.
