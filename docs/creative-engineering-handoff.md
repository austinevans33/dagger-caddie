# Creative and engineering handoff

Creative owns visual direction, references, artwork and UX approval. Engineering maps approved designs to existing state and verifies the result on the intended iPhone viewport. The owner controls production release. This checkpoint introduces no global theme, navigation redesign, backend changes or deployments.

## Release and course status

| Surface | Verified reference | State |
| --- | --- | --- |
| Public Pages | Renaissance main `7f836895aa48efda1d60042e87e65281f54da42b` | Public HTML, Clubhouse module and stylesheet matched this tree in the previous live check. This is the rollback reference for a successor release. |
| Ascendancy | PR #140 at `7a5eea7c76883eaae7b62c96a50a888100fba67d` | Browser test repair for Club Services, branding and progress. Caddy/course and visual checks passed. Course rehearsal passed. Production promotion reached the two-client staging check and failed because one browser did not retain the archived room after reload. Hold release pending investigation. |
| Vanguard | PR #141 at `eecb40458618b881c216bfd31773a4037e593178` | Lab and Caddy/course CI passed. Course rehearsal remains pending at this observation. |
| Dual Command | `feature/dual-command` | Extracted analytics contract, date filters, equipment comparison and this handoff. No additions to the course catalog. |

Course preflight reports 56 catalog entries, 56 scorecard-ready, 56 Ghost-ready, 16 fully drawn, 28 with some drawing coverage and 483 mapped holes. The count is for the bundled curated catalog. It does not count the national discovery queue or prove public availability for inventory-only records.

## Screen contracts

| Screen | Real data and owner controls | Loading, empty and error states | Source and interactions |
| --- | --- | --- | --- |
| Clubhouse | Verified active course and tee, physical hole, saved progress, handicap when present, dated trip. Play Golf, Resume, Yardage Book, Invitational, Performance Lab, Club Services and Account. | No active round, handicap unavailable, no upcoming trip. Keep Play Golf available without cloud data. | `clubhouse-home.js`, `starters-desk-session.js`. Preserve native return paths and the exact original wordmark and seal assets. |
| Starter’s Desk | Course search, verified tee list, physical starting hole, Caddy selection and check-in. | Searching, no results, missing tee data, local save failure, archive confirmation on replacement. | `starters-desk-ui.js`. Starting hole survives check-in, and selecting a new round must use the existing archive operation. |
| Live Round | Course, hole, par, tee yardage, gross strokes, score to par, full card, round length, previous/next, shot entry, Yardage Book and copy/new round. | Scorecard-only or missing verified facts, partial card, complete card, storage unavailable. | `solo-scorecard.js`, `solo-scorecard-ui.js`. Corrections use the same scoring path, and progression follows physical hole order. Must work offline. |
| Yardage Book | Verified course, tee and hole, vetted geometry when present, golfer-selected target and the Caddy handoff. | Mapping unavailable, scorecard-only fallback, unavailable GPS or conditions. | `yardage-preview.html`, `yardage-live.js`, `yardage-caddy-handoff.js`. Visually distinguish schematic maps, GPS, measured performance and Ghost traces. |
| Intelligent Caddy | Active round context, actual target, bag, measured profile and available course/weather context. Ask Caddy and open shot entry. | Course or target needed, weather unavailable, AI pending or offline. Do not block check-in or scoring. | `ai-chat.js`, `caddy-club-baseline.js`. Preserve source and confidence in all advice and keep target distinct from measured carry. |
| Performance Lab | Measured per-shot carry/side, optional measured spin, club, date, session type/name, equipment label and representative marks. Import, record, edit, delete, filter and compare. | Empty bag, no measurements, empty filtered sample, duplicate CSV, invalid row, stale edit. | `performance-lab.html`, `performance-lab.js`, `performance-analytics.js`. Plots use measured per-shot coordinates. Text history is the accessible alternative. Sample filters do not alter Caddy. |
| Games and Ledger | Existing local wagers and score entry, owed/settled status and game history. | No active local games, incomplete result, tied or pending settlement. | `index.html` and `ledger-settlement.js`. Preserve money in integer cents and leave real transfers to players. |
| Money Room | Host/guest, QR or invite URL, shared room and score state when authorized. | Joining, waiting, stale or disconnected, invalid invitation and permission errors. | `money-room.js`, `room-session.js`, `room-recovery.js`. Staging browser qualification remains pending. No new shared capability is asserted. |
| House Ghost | Opponent, scored and pending holes, simulated shots where mapped, playback, fast play and archived results. | Scorecard-only fallback, ongoing match and interrupted playback. | `ghost-preview.html`, `house-ghost-round.js`, `house-ghost-playback.js`, `ghost-mapped-landings.js`. Clearly identify simulation. |
| All Heart and Club Record | Existing offers and accepted/pending/completed challenges with permanent recorded receipts. | No eligible offer, declined, failed and completed. | `all-heart-inround.js`, `all-heart-receipts.js`, `all-heart-journal.js`. Keep deliberate acceptance and quiet cadence. |
| Invitational and Tournament HQ | Itinerary dates, courses, player/team roster, scoring and standings for configured competitions, saved history and next edition. | No trip, incomplete round, unknown price/access, unavailable itinerary. | `trip-championship-ui.js`, `trip-championship.js`, `trip-architect.js`. Keep posted scores tied to physical hole and course identity. |
| Bounty, Treasury and Honors | Confirmed local bounty claims, cents-based obligations and adjustments, settlement status, results and annual editions. | Unconfirmed, disputed, unpaid, no finished editions. | `trip-treasury.js` and the Invitational. An obligation, confirmation and actual transfer are distinct. |

Module names above default to `app/61f9e9de0a/` unless they refer to root HTML. Main entry points are `index.html`, `yardage-preview.html` and `ghost-preview.html`.

## Running reference captures

- [Production-era Renaissance Clubhouse](https://chatgpt.com/library?file_id=libfile_0ef9819fdcb8819193ff01cb98ef1c6f&account_id=personal)
- [Ascendancy Starter’s Desk](https://chatgpt.com/library?file_id=libfile_b83dea8bd1308191b8ca60c8e16b235f&account_id=personal), [Live Round](https://chatgpt.com/library?file_id=libfile_e1f4636d7ef08191b98d30b2a101d48b&account_id=personal), [Invitational](https://chatgpt.com/library?file_id=libfile_356272d8037c81918032fee3a273abc8&account_id=personal)
- [Vanguard Lab with QA fixture](https://chatgpt.com/library?file_id=libfile_627ac7eadfec8191bb20fb14c4273fe3&account_id=personal)

These are running reference captures for data density and supported states. They are not approved design specifications. Design handoff should specify at least default, populated, loading, empty, and error states, and keep controls reachable on narrow iPhones with the keyboard and home indicator visible.

## Analytics and verification

The analytics module is DOM-independent. It accepts the existing shared local measured shot log and returns validated shot rows, inclusive date/session/equipment subsets, quantiles, lateral and spin summaries, adjacent club gaps and comparable equipment profiles. Equipment labels stored on a shot snapshot survive active bag changes. Old records retain their timestamps and source fields. Until explicit equipment selection is introduced to Caddy, its existing all-shots club selection remains in effect.

170 Node tests pass, including recorded-vs-simulated separation, sparse spin samples, sample selection, date boundaries and equipment separation. Browser replay covers manual entry, import deduplication, comparisons, dates, editing, deletion, reload and the shared Caddy measured profile. No course production, real payment, shared-room write or production release was performed in this slice. Next engineering task is explicit optional measurement mapping and tested, configurable Caddy equipment selection without discarding the golfer’s historical records.

Runtime source for Dual Command is `39a7f2b6f5f7421b5e61c6669bbb4d7a36cc99d2`. Chromium and WebKit each reproduced the fixture at 375, 390 and 430 CSS px with local-only traffic. Local immutable bundle verification includes the new analytics module. Shared staging failure is tracked in Actions run `47824828676`. The archive failure needs investigation of the confirmed archive snapshot and storage persistence on each client before another release run.

## Continued engineering

The Lab accepts a file or pasted CSV. Canonical CSV still works directly. For other layouts, map club, measured carry and signed lateral columns and confirm yards or meters. Backspin in rpm is optional. Blank spin is absent and invalid values are rejected. The measured shot log and session labels remain local.

Money Room now retains its local reconnect bookmark until archive storage succeeds. A returning participant can recover a finished match using the matching saved invitation and a confirmed server read. Fresh joins still reject finished rooms. An open-room local snapshot cannot replace a finished result. Staging assertions wait for recoverable local history after reload and still require exactly one archive and the same payouts. The patch needs the deployed two-client check before release.

PR #141 and PR #142 passed their recorded Lab, Caddy/course and course rehearsal CI. The public release remains Renaissance. This slice adds no course coverage. Scope is import and recovery, without a new visual design or Firebase rules changes.

Continued engineering runtime source: `34bce20f0da08070e4706da55768c8a0730df54b`. Local verification: 173 Node tests, four promotion tests, the pinned bundle, and Chromium and WebKit imported the same test export with explicit meter and rpm mapping at 375, 390 and 430 CSS px. Deployed Money Room recovery remains a release gate.
