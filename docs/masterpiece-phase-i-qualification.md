# Operation Masterpiece Phase I

Draft [PR #156](https://github.com/austinevans33/dagger-caddie/pull/156) reconstructs the member journeys on top of Signature. The live and rollback baseline for this promotion is `d4c71c60e24f5bdf34c1742fcc2e3c20353b68b1`. The team’s [Masterpiece punch list](signature-handover.md#masterpiece-punch-list) remains the source for open polish and data checks.

| Mission | Implemented in the candidate | Acceptance and follow-through |
|---|---|---|
| 1. Competition ecosystem | The Grounds exposes seven playable formats. Money Room, Ticket Window and Ledger have separate views and reuse the same underlying scoring, wager and settlement engines. All Heart, live-round and Ghost routes open contextually. A contextual ticket can return to its source. | Browser scenarios exercise exclusive ticket tabs, payout math, manual confirmation, history and return to the current scorecard hole. Hosted staging covers two sessions, synced scores, final balances, and archive recovery. Physical QR and reconnection remain open. Remote ticket acceptance and evidence-backed odds stay tracked. |
| 2. House Ghost | Opponent selection, solo start and playback use the existing Ghost match engine. Four match tiers and the practice personalities retain distinct faces. Finished rivalries show actual wins, losses and halves for the selected tier. | Replay mapped Shining Rock from every routed tee, nine-hole and shotgun starts, persistence, and the scorecard fallback on other courses. Confirm the installed view on the physical phone. |
| 3. Lab and equipment | Lab Equipment is the only member destination. The old bag-tools route redirects to it. Add, edit, replace and retire, Cloud Golf Bag, saved wedge feels, legacy range import and local backup recovery live there. The seven category plates remain on the controls and rows that use them. | Recovery leaves omitted fields intact, keeps a pre-restore copy and retains measured shot history. Range averages preserve manual carry overrides. Cloud Golf Bag still uses the existing signed-in implementation. Verify a signed-in round trip on the phone. Equipment card density, editor controls and Caddy shot-recording presentation stay on the punch list. |
| 4. Starter’s Desk | One Desk handles course search, recent playable courses, tee choices, caddie and starting hole. The Desk checks map coverage for the selected starting hole without blocking check-in. | Exercise verified tee choices, coverage fallback, starting hole, and scorecard preservation through reload. Inspect the iPhone keyboard and scroll behavior. |
| 5. The Grounds and Clubhouse | The Grounds surfaces all seven formats and House Ghost. Club Services groups on-course actions, competition, and member records and equipment. Club Record and Lab keep dedicated routes. | Hosted mobile screenshots test Clubhouse at 320, 390, 430 and 768 CSS px, plus transitions into the round, The Invitational and The Lab. Compare the installed Clubhouse after release. |
| 6. Global design and navigation | The five-destination Signature dock governs the member routes. Legacy competition content is isolated by destination. Handicap Index reads the last confirmed account value, and shows an empty state when unavailable. | Exercise active navigation, tap targets and page width. The hosted account fixture verifies confirmation, reload, write retry, account change and preserved bag/memory fields. Actual signed-in storage in the installed iPhone remains a device check. |

The promotion and rollback procedure is in [production-promotion.md](production-promotion.md). Review hosted results on the exact candidate revision. Production promotion requires specific authorization for that revision and rollback pair.

## Phase I release acceptance

The Shining Rock rehearsal covers the joined two-session room, a score correction on both sessions, all 18 holes, final room balances and archive recovery. The same scenario records a separate local proposition ticket from All Heart, resolves it against the final result, confirms payment in Ledger, then records a hole in Bingo Bango Bongo. The rehearsal captures mobile evidence of the open ticket, populated room standings, final room payouts, resolved ticket, Ledger payment and the Games scoreboard. Staging names and amounts are isolated fixtures. Shared ticket acceptance and data-backed suggested odds remain outstanding.

The production-root browser suite opens all seven game formats from The Grounds and records a hole or Snake event in each. The Clubhouse and Live Round use the official match tier portrait. Standalone practice retains its distinct player-selectable identities, including The Veteran. Clubhouse capture checks a populated record against its named rival and portrait.

Before authorizing promotion, review the exact PR head's hosted gate and Shining Rock evidence with the rollback commit shown above. For installed acceptance after an authorized promotion:

1. Open the existing iPhone shortcut. Keep the installed shortcut and site data.
2. Confirm the Clubhouse and signed-in Account, then compare the saved Handicap Index, bag and carry estimates, measured shots and round history against the member's records.
3. Resume the existing round. From its current hole, open Ticket Window and return to that hole. Open The Grounds, Money Room and Ledger, and check preserved competition records and balances.
4. Confirm The Invitational opens through the same shortcut. Check House Ghost opponent selection and the Lab's Equipment tab.
5. If essential member data appears missing, stop before editing it and identify the first affected screen. Follow the documented release rollback procedure if the candidate caused the loss of access.

## Phase II punch list additions

- Starter’s Desk presentation and iPhone search and keyboard refinement.
- Advanced equipment settings, equipment card density, editor controls and AI Caddy shot-recording presentation.
- Competition navigation density across The Grounds, Money Room, Ticket Window, Games and Ledger.

These items supplement the [full Masterpiece punch list](signature-handover.md#masterpiece-punch-list).
