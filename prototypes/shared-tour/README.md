# Shared Tour foundation

This directory is an isolated executable prototype. It has no production import, callable export, client route or Firebase rules change. Run `node --test prototypes/shared-tour/*.test.mjs`.

## First shared pilot

Reuse the app’s existing Firebase Authentication UID and Auth-backed callable/transaction pattern from Tournament HQ. Establish shared Tour event membership through a server-verified invitation. Keep private entry documents keyed by authenticated UID and event, and expose a separate member-only read projection keyed by safe public member ID. Rounds can be played asynchronously while the event is open. The event uses server time and each member has one revision stream per event.

The gross pilot uses competition flights with immutable course/version, tee, scoring, putting, mulligan and simulator setup policies. Players in separate flights play the same championship edition independently from different venues. Only equivalent setups share a gross leaderboard. Cross-course normalized competition requires verified course ratings/slope, an approved handicap policy and recorded course/tee provenance. Until then, course-specific gross scores remain in their own flights.

The pure reducer demonstrates membership, ownership, a locked flight, a server-resolved setup match, one card per round, optimistic concurrency, exact retry handling, retained correction audit a safe standings projection and director-only finalization after close. Production adapters must validate transport schemas, derive flight compatibility from declared settings and server-owned course evidence, and use a transaction for idempotency receipts, entry mutation and materialization. Rounds require member attestation. A screenshot increases traceability and cannot independently authenticate how a round was played.

## Backend qualification

Verify callable sign-in, nonmember denial, invite expiry/reuse, parallel round submissions, stale revision recovery, clean close vs. simultaneous writes, and read isolation against Firebase emulators. Preserve existing local solo careers. Introduce shared events through explicit signup and projected results, with no automatic import of prior local data. Archive finalized event and flight standings immutably, then derive member rivalries from repeated comparable finishes. Layer team formats on the existing captain authority after the member pilot.

The isolated command adapter binds request.auth.uid, handles member-only reads, asks a server-side resolver for setup evidence and composes round writes and final archives into a single injected transaction. Its tests use a fixture transaction adapter. Firebase emulator verification and production registration remain separate.
