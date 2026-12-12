# Masterpiece secondary destination reconstruction

The production checkpoint is `8f2ff71e7c7de047508a12c48d3763e66819aff0`. Keep this release available as the rollback target. The working branch builds on the compact header in PR #157.

| Surface | Routes and interactions inventoried | Candidate change or remaining verification |
|---|---|---|
| Club Services | Dock More, direct More link, close and return, Starter’s Desk, Yardage Book, The Grounds, House Ghost, Money Room, Ticket Window, Ledger, Club Record, Lab Equipment and Member Account | Dedicated compact dialog opens above the current destination. Closing preserves the active view. |
| The Grounds | Seven game launches, active scorecards, rules, game history, House Ghost | Shares the competition destination navigation with the club rooms. Revisit legacy game forms, result tables and archive disclosures individually. |
| Money Room | Host, join, QR, invitation retry, roster, scorekeeper, spectator, standings, score correction, undo, finish, archive and recover | Host and join each display their own form. The host’s entered personal score can prefill a blank score on a fresh room connected to the exact round. The scorekeeper still confirms the complete group score. Shared and personal round correction and undo require further qualification. |
| Ticket Window | New Ticket, open and resolved lists, context return, stake, odds, acceptance, local resolution, cancellation | Retains the existing ticket editor and engine. Review populated states with active room and round context. Shared acceptance and data-backed odds remain open. |
| Ledger | Ticket history, unpaid balance, mark/undo paid, group settlement, room archive, exports, backup and legacy recap | Keeps existing settlement safeguards. Review transfer and offline copy, archive layout, recovery and long records separately. |
| Member Account | Sign-in/out, cloud profile, Handicap Index entry, local profiles, recap, caddie personnel and legacy course/hole notes | More links directly to the existing account. The Clubhouse handicap editor uses the confirmed saved value. Reconstruct remaining nested account and member tools and verify signed-in recovery. |
| On-course destinations | Starter’s Desk modal, previous courses, tees, maps, scorecard fallback, House Ghost launch and return, Yardage Book controls | Preserve existing primary compositions and engines. Audit interior forms and expanded states. |
| Club Record and Lab Equipment | Standalone URLs, tabs, retired clubs, editors, imports, recovery, cloud bag, bag-tools redirects and shot history | Keep previously approved primary screens. Verify secondary controls, saved-data integrity and signed-in/offline recovery. |
| Legacy routes | Existing iPhone shortcut, direct Signature and invite links, legacy bag-tools, equipment and recap URLs | Keep origin, URL and storage keys. Test authenticated recovery on the installed device during acceptance. |

Money Room, solo scorecard, local formats and tournaments have different participant and scoring requirements. The existing Invitational link consumes active solo scores. A general score feed still needs course, round and participant matching, guarded corrections/undo, and a two-session rehearsal. No changes to Firebase authorization or money calculations are needed for the current UI work.

Before requesting deployment, rerun the immutable release checks, production promotion gate and Shining Rock rehearsal on the exact candidate. Compare 320, 390 and 430 px mobile captures against Clubhouse and confirm populated, empty, loading, failure and offline/recovery for each surface above.

## Consolidated reconstruction checkpoint

- Club Services and all ten destinations were exercised at 390 CSS px using the shipped UI and an isolated Shining Rock round.
- Money Room separates host and join. Invitation sharing and match-copy controls use one disclosure with the existing QR anchor and room handlers. The rehearsal checks that loss of connectivity disables scoring and that a fresh server result unlocks it. Room recovery remains tied to the same account and round.
- Ticket Window keeps context-specific return actions only while its destination is open. The composer has one surface and retains the existing odds, stake, validation, save, resolution, and settlement behavior.
- Match Play and the selected game share input and scorecard styling. Competition Archive has its own forest-green surface. Expanded caddie and member tools use their existing outer disclosure as their entry point.
- The production account and installed iPhone still need acceptance with the owner’s existing signed-in identity. Shared ticket acceptance and a general cross-competition score feed remain project gaps.
