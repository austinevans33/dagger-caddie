# Operation Signature engineering handover

Recovered December 10, 2026. The historical build and review evidence is in [signature-checkpoint.md](signature-checkpoint.md). Use this handover for current release decisions and update it at every major checkpoint.

## Production, staging and candidates

- [GitHub Pages production](https://austinevans33.github.io/dagger-caddie/) serves Yardage Book PR [#150](https://github.com/austinevans33/dagger-caddie/pull/150) at `749a4a1253f7da585c95462720fec743a8c45651`. The main branch, all 195 independently compared public URLs, successful Pages deployment `8409472763`, fetched launch HTML, and fetched runtime source marker agree. The bundled source marker is `621544b65299346b368910a0718989c9698c049b`. The previous release is PR #149 at `e1e353b181e7ea18acb2be9667b0df14b148dc7b`.
- [Firebase staging](https://dagger-country-club-staging.web.app/) answers with different HTML and exposes no version marker at the checked root, playtest or production runtime paths. Its exact release is unverified. The old pinned Firebase rehearsal URL in the promotion guide returns 404. Use a current, explicitly pinned staging rehearsal for new two-phone evidence.
- The working Git refs for the open Signature releases are House Ghost `feature/approved-signature-house-ghost` at `e9af2371b979033dfbfb38bc384d68fdf537d694`, Invitational `feature/approved-signature-invitational` at `07ccee8a1421d9a3b48309177b7220c920d7f8f3`, and All Heart `feature/approved-signature-all-heart` at `e46b9b5f6385ca6032b547baa037eb16e5104af1`. GitHub REST snapshots returned different PR head IDs for these branches during recovery. Reconcile the displayed PR, check-run SHA, and Git ref before any promotion. The promotion, mobile, and course rehearsal workflows passed for both `07ccee8` and `e9af237`. The All Heart rehearsal for `e46b9b5` was cancelled while its Signature mobile review passed.
- Ticket Window [PR #154](https://github.com/austinevans33/dagger-caddie/pull/154) is isolated on `feature/signature-ticket-continuity` from PR #150. Recovery found local commit `25491d8e1bcdfea9316fb0db9efc11791d99d1d9`, an uncommitted bundle-pin diff, and 390/430 px captures in the previous workspace. The candidate incorporates the recovered changes and fixes while leaving the previous workspace and its other uncommitted workflows and Trip Championship edits intact. The recovered Ticket Window stack was built above All Heart and Invitational. Those releases can proceed independently.
- Older open PRs include Lab #145, import recovery #146, Course Factory #122/#125, and the Kingdom promotion #124. Keep those lanes intact. PR #148 already contains the Lab and import work relevant to the current release.

## Eleven assignments

| Assignment | Implementation and release state | Visual contract |
|---|---|---|
| Clubhouse | Signature deployed in PR #147. Historical byte verification and owner iPhone launch passed. Sign-in indicator and presentation refinements remain open. | Design Bible 002 and approved Clubhouse Reconstruction |
| Lab | Signature deployed in PR #148. Owner confirmed the Lab opened and the handicap persisted. Equipment art, typography and empty states remain open. | 003 and approved Lab Reconstruction |
| Live Round | Signature V2 deployed in PR #149. Historical 193-URL verification and mobile browser scoring passed. | 004 and Live Round Reconstruction V2 |
| Yardage Book | Deployed in PR #150. Prior mapped-hole and score-only fallback qualification is documented in the checkpoint. | 005 and approved revised Yardage Preview Candidate |
| House Ghost | Legacy playback is live. Signature playback and recorded-hole momentum are implemented on open PR #151. Verify its exact head and release gates. | 006 and House Ghost Preview Candidate |
| Invitational | Existing trip and tournament features are live. Signature Trip Architect/HQ is in open PR #152. BUG-002 remains open through a successful Pages release and installed shortcut replay. | 007 and Invitational Preview Candidate |
| All Heart | Existing challenge engine is live. Signature offers and earned Nicklaus art are in open PR #153, stacked on #152. Exact-head promotion and rehearsal need reconciliation. | 008 and All Heart Preview Candidate |
| Money Room and Games | Existing Firebase room, QR, local game and archive flows are live. Signature preview and handoff recovered. Executable integration and authenticated two-phone verification are outstanding. | 009-1 and Money Room Preview Candidate |
| Ledger | Existing proposition resolution, mark-paid, and game recap are live. Signature redesign and the linked Room/Games reconciliation are outstanding. Ticket Window work reuses the live Ledger. | 009-2 and Money Room Preview Candidate |
| Club Record | Existing challenge records are live and PR #153 dresses documented earned receipts. The full Signature Club Record remains open. | 010 and the supplied Club Record Preview Candidate |
| Ticket Window | Recovered and revised executable candidate. Existing local wagers, YES/NO, manual outcomes, history and mark-paid remain authoritative. Live Round, standalone Ghost, in-app Ghost, Money Room, Games and existing Dare routes lead to the same form. Remote participant acceptance and supported statistical odds were absent from this proposition engine. The candidate labels agreed odds and local recording. | Approved Ticket Window JPEG following the ten-assignment Bible |

## Reference recovery

The governing `Dagger_Signature_Engineering_Package.zip` contains `Dagger_Signature_Design_Bible.pdf`, `Operation_Signature_Work_Prompt.md`, and the 19 numbered originals. The previous Work workspace `/workspace/scratch/07c1afbc79b3/` held the unpacked set under `signature-input/review` and the owner-supplied reconstruction archives under `upload`. The eleventh reference is `upload/F5F56BAB-6482-4AFD-B7AE-9BE304FD340D.jpeg`. Prior executable comparisons are under `dagger-delivery`, including `money-preview/source/HANDOFF.md` with the QR-first and Ledger requirements. The current Work attachment `Dagger_Club_Record_Preview_Candidate(1).zip` adds the complete standalone Club Record preview, its approved reference, artwork, and `HANDOFF.md`. The handoff requires approved visual review before integration. Use the original chat attachments if the historical workspace is unavailable. Preserve the original repository wordmark and circular seal. The creative balance is 70% modern sports technology and 30% country club heritage.

## Masterpiece punch list

The previous tracker references CH-01–07, LAB-01–12, and LR-01–04, with LR-05–09 subsequently recorded. The exact item-by-item text was only partially recovered. Keep these areas open pending reconciliation and screenshot review.

| Area | Open inspection items |
|---|---|
| Clubhouse | Header and seal proportions, destination placement and mobile navigation, meaningful active-round and data presentation, Ghost/course links and fallback states, visible authenticated status in Account |
| Lab | Equipment artwork, chart type and units, gapping and metric selectors, included/excluded shot labels, session and equipment filters, loading and empty states |
| Live Round | Outdoor readability, spacing and visual hierarchy, replace default blue styles, character-specific Ghost portraits, style legacy scorecard, muted-label contrast, align cockpit and scorecard typography |
| Yardage and Ghost | Verified course and tee labels, real vs simulated shot labels, weather timestamp and fallback, map viewport and scoring dock, recovery of hole and Ghost history, Ghost momentum refinement |
| Invitational | BUG-002 legacy layout on installed shortcut, old charcoal panel/lime CTA/controls, underlying Clubhouse visibility, wrong nav selection. Verify exact production assets and installed navigation after release. |
| Ticket Window | Small-screen fit and dock, ticket artwork and engraving, entry and return from active rounds, Ghost and Money Room, honest local status and odds, wager history and Ledger totals, Dare entry without a pre-submitted bet |
| Money Room, Games and Ledger | Host QR and guest identity, room recovery, Firebase participant permissions and scoring, Nassau/Skins/BBB, settlement confirmation and audit trail, history and real balances |
| Cross-feature | 320/390/430/768 px and installed iPhone, hierarchy, touch targets, visible focus and copy, real data and units, signed-in/out and offline behavior, Firebase sync, share links, regressions across saved data, Caddy, scoring, wagers and recovery |

BUG-001 handicap write and reload was confirmed by the owner after PR #148. Keep it in the regression suite.

## Qualification and deployment

Ticket candidate passed the immutable bundle check, four Python promotion tests, the 18-hole Shining Rock source check, 175 Node tests and six Chromium scenarios covering local tickets, exact preview math, filters, explicit mark-paid confirmation, reload, manual Ghost results, direct standalone Ghost entry without a course check-in, and All Heart. Creation, odds, tabs, navigation and resolution were also checked at 320, 390, 430 and 768 CSS px. In the visual review, the decorative ticket art and compact open-slip actions still differed from the reference, and the reference’s remote acceptance status and suggested odds had no supported local data. Browser fixtures are isolated from Firebase writes. Physical-device sync, independent mobile visual review, and exact-head hosted promotion remain release gates.

Follow [production-promotion.md](production-promotion.md). Run the immutable bundle check, production promotion and course rehearsal against the precise PR head. Record the head and rollback tree and confirm authorization specifically applies to that pair. Branch-root Pages publishes from `main`. After an authorized release, wait for the success record and verify the public bundle against the released tree using `python3 scripts/production-bundle.py --verify-live`. Open the same launch URL in Safari and in the installed shortcut. Keep the existing origin, launch path, profile and storage. Roll back through a revert of the promotion commit and verify the restored tree after Pages reports success. Keep Firebase, browser storage and other branches intact.

## Next executable assignments

Reconcile PR #152 exact head and recorded authorization independently of the wider rollout. The public bytes still precede the Signature Invitational, so a shortcut cache defect remains unproven. After the qualified release, compare the public root and `?signature=trip` entry against the installed shortcut without requiring local development setup. Reconcile #151 and #153 separately, accounting for their base branches and retesting after any integration that changes their head. Review Ticket Window screenshots against the original JPEG and exercise both on-course entry and cross-feature regression paths. Then integrate the QR-first Money Room, Games and Ledger preview into the existing engines and continue the full Club Record build. Carry the Masterpiece list into the engineering and owner screenshot reviews.
