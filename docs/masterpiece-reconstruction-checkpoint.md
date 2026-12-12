# Final reconstruction checkpoint

## Recovered baseline

- Production and rollback are `8f2ff71e7c7de047508a12c48d3763e66819aff0`.
- PR #157 was reviewed at `ea54c685f4aa4532318666f0b1807902e45dd187`. The Production Promotion Gate, Shining Rock rehearsal, mobile review, Lab and Caddy checks passed on that commit. That evidence qualifies the reviewed revision only.
- The nine-page Secondary Visual Acceptance report was rejected. Its Clubhouse capture remains the visual benchmark. Existing artwork and storage were retained.

## Route and state inventory

| Destination | Canonical entry | Changes in this checkpoint | Remaining work |
|---|---|---|---|
| Clubhouse | Root / Clubhouse | Reference only. Kept approved artwork, actions and typography | Installed device comparison |
| Club Services | More | Existing directory and task return preserved | Each nested route at large text and keyboard-open on device |
| Starter’s Desk | More / Starter’s Desk | Course selection before editable round settings; verified tees, map status, starting hole and caddy retained | Keyboard-open and larger text on iPhone, offline/error state evidence |
| Yardage Book | More / Yardage Book, or active round | Shared member masthead; rendered verified Shining Rock Hole 18 and full-map state | Full measured-shot and Ghost trail matrix, unavailable-data and weather states |
| House Ghost | More / House Ghost or Grounds | Shared member masthead and existing portrait/game paths | Active and completed presentation and state review |
| The Grounds | More / The Grounds | Existing format launch and shared competition navigation retained | Reconstruct and compare setup and scoring interiors for all seven formats |
| Competition Archive | Grounds archive or Ledger archive action | Record-family picker displays one existing result view. Backup and refresh use one secondary disclosure | Populated archive and restore checks across formats |
| Money Room | More / Money Room | Live header owns format/stake/progress. Retired repeat format tiles and hid inactive setup. Existing QR and scorekeeper controls are retained | Verify full host and guest states, long rosters and long archives on device |
| Ticket Window | More / Ticket Window or live context | Contextual composer suppresses competing route selection while editing. Local recording label is explicit. An active scorekeeper can reuse the confirmed room names in the draft | Shared acceptance blocked, manual and multi-participant journeys need more state evidence |
| Ledger | More / Ledger | Reuses shared competition controls and existing settlement path | Visual review of receipts, outstanding and paid, correction flows and archive density |
| Member Account | More / Member Account | Existing account route and stored data path retained | Visual reconstruction of all expanded, recovery and signed-in controls |
| Club Record | More / Club Record | Existing record engine and approved direction retained | Full populated, empty and historical state verification |
| Lab Equipment | More / Lab Equipment | Existing Lab and legacy route recovery retained | Verify equipment categories, all edits, measured records and selector labels on device |

## Shared ticket acceptance and score propagation

The deployed Firestore rules at `firestore.rules` deny both reads and writes on `/competitions/{competitionId}`. `/rooms/{roomId}` allows only the scorekeeper to update the shared scorecard. Guests can create or update their own invitation membership document, which authenticates a UID but does not make a roster display name a stable participant identity. The existing backend exports Tournament HQ and Caddy, with no ticket transaction endpoint. The current local ticket path can record and resolve agreed terms on one device and produces no shared obligations.

The safe continuation is an authenticated transactional ticket endpoint that checks room membership, authenticated recipients, role-specific state transitions and idempotency. Reuse the existing financial record contract. Verify accept, decline, withdraw, concurrent decisions and corrections in staging. Ship the backend only after explicit authorization for the required functions deployment and any rules changes. Never use a room host write, display-name match or client-local flag as consent.

The proven host prefill uses an exact current round identity and a known hole. Tournament HQ already has its own authenticated scoring transaction. General score propagation still needs a stable UID-to-player/competition mapping, a versioned authoritative player-hole record, and correction/undo rules that can drive existing competition engines. Begin with same-round scorekeeper strokes, verify conflict resolution and recovery with two sessions, then add consumers explicitly. Bingo Bango Bongo events and subjective propositions remain explicit entries.

## Verification and release status

Use the exact candidate in PR #157 for the production gate, Shining Rock rehearsal and mobile review. Preserve production until the visual matrix, shared acceptance dependency, score propagation and owner installed-device acceptance are addressed. Current browser emulation proves viewport behavior only. It cannot verify the installed shortcut, keyboard, or the owner’s authenticated data.

## Final visual reconstruction order checkpoint

- Source under test: `a7347dbe142e956fa9fec83f01b02d041fd5a8b5`. Production root compared byte for byte with `14ec9c974b520ca2eb83212c62d1431921bd3b27`, the current pre-change release and preferred rollback revision for any eventual visual promotion. The historical pre-PR #157 rollback remains `8f2ff71e7c7de047508a12c48d3763e66819aff0`.
- The reusable Invitational hero now supplies the seal, transparent wordmark, artwork and typography in Invitational, Lab, Club Record and the root competition, account, Ghost and Caddy destinations. Clubhouse still uses its approved composition. Contextual Yardage, standalone Ghost, and 19th Hole mastheads remain. Live Round and reachable legacy views still need direct visual inspection.
- The root startup surface conceals the old DOM while the Signature module initializes. A delayed-module Chromium test verifies concealment and reveal. The slow-load surface offers retry. Neither the manifest nor saved data is changed. Installed WebKit startup and recovery remain unverified.
- Grounds shows the seven games directly. The existing independent Ghost recovery hook shares the former search script and remains loaded. Ledger's competition backups now live under member settings. Permanent members no longer see ordinary sign-in and registration controls by default. The Lab has direct measured-entry and import actions.
- Local qualification: 177 Node tests passed, 45 of 46 Chromium scenarios passed, including all six complete Shining Rock Ghost tee variants, all seven game formats, local wager resolution and contextual scorecard return. Caddy shot recording timed out waiting for `#dccTurnShotLog`. The identical test failed on current production source. Chromium reported `ERR_EMPTY_RESPONSE` loading Firebase CDN scripts. The Caddy scenario passed in an isolated rerun that supplied the unmodified Firebase CDN JavaScript, with no simulated Firebase writes.
- The updated immutable bundle pin passed comparison for 224 release files and nine unchanged launch/config assets. All four promotion tests passed locally. Hosted promotion and installed-device acceptance are unverified for the revised PR #159 head. The source revision is a draft, and deployment authorization is premature.
- The separate multiplayer work remains in [PR #158](https://github.com/austinevans33/dagger-caddie/pull/158) with the local `masterpiece/multiplayer-foundation` branch also retained. Its staging IAM access and verification of current staging rules are tracked in the multiplayer transition plan. Shared acceptance and new score projection remain disabled in the visual candidate.
- Next executable work: verify ordinary Caddy startup using the hosted browser path, finish Money Room authenticated-name reuse and progressive setup, audit all remaining account/recovery and competition interiors, and complete populated, offline and recovery evidence against the full route inventory above before obtaining exact authorization.
- Follow-up runtime `0d7cfea67f65ca10e8771aa8ac8a0f591d13f066` consolidates the duplicated Lab recording action found in hosted Chromium. The Lab capture passed locally at 320, 390, 430 and 768 CSS pixels. Startup now uses the local stylesheets to release the loading surface. Royal Standard's before/after runner now pairs the baseline root with its own shell assets rather than loading a baseline shell within the candidate root.

## Final execution candidate

- The shared Invitational-style header extends to Yardage Book, standalone House Ghost and the 19th Hole. Embedded Ghost playback remains compact. Live Round shares the seal and brand component with a compact close action and a balanced four-action layout. The approved Clubhouse remains the visual benchmark.
- Money Room reuses the verified Firebase display name when it fits the existing scorecard limit. Each golfer can still supply a scorecard name. The host sees the roster requirement for the chosen format. Room membership and authorization still use the existing Firebase UID path. No rules, backend or settlement logic changed.
- The membership drawer uses one dark surface. The existing registration, password recovery, Golfer Memory and browser-local recovery paths remain intact.
- Rendered local inspection covers startup under a deliberately delayed module, Clubhouse, Starter's Desk, Live Round, Club Services, Grounds, House Ghost, Money Room host and join, Ticket Window, Ledger, Member Account, Invitational, Yardage Book, 19th Hole, Club Record and Lab overview and equipment. Standalone headers were checked at 320, 375, 390 and 430 CSS pixels. Local smoke evidence uses fixture or empty state where an authenticated service is unnecessary.
- Current production and rollback baseline: `14ec9c974b520ca2eb83212c62d1431921bd3b27`. The isolated multiplayer PR #158 remains outside this release. The installed shortcut and Firebase configuration stay unchanged.
- Inspect the exact PR #159 commit's hosted checks before requesting production authorization. After an authorized merge, wait for Pages, verify bundle bytes, then check the existing installed shortcut, signed-in Handicap Index and saved round. Revert the promotion if the installed launch or existing data access regresses.
- The hosted Money Room rehearsal caught a first-open race where the initial Firebase identity callback could clear the name typed while authentication was starting. The corrected name resolver keeps the entered name, falls back to a verified display name when available, and leaves the original staging scenario intact so the next hosted run can verify the race.
