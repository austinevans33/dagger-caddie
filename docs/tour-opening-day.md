# Tour Opening Day release candidate

Opening Day contains the solo Tour from PR #160, the Caddy consolidation, and real Trackman Course Play summary parsing. Firebase deployment files, project configuration, data rules and Functions are unchanged from Masterpiece. The Tour still uses the original single-device career record and existing Club Record integration. Expansion and Shared Tour are independent work.

## Genuine screenshot coverage

| Public simulator evidence | Checks |
|---|---|
| [Golf.nl Trackman Course Play](https://www.golf.nl/de-baan-op/breaking-100-met-roy/indoorgolf-bij-ruff) | OCR identifies Princenbosch Golfclub, Course B/C and 2026-01-19. The image is a round summary. Tees and individual scores remain blank. |
| [BMW TrackMan Invitational](https://bmw.trackmaninvitational.com/images/Scorecard_Image_720x561.webp) | The published scorecard has dense, perspective-distorted cells. OCR leaves unreadable score rows blank for member review. |
| [SkyTrak Quail Hollow](https://forum.mygolfspy.com/topic/66400-skytrak-2024-forum-review/page/11/) | The public screenshot shows the back nine. OCR does not make the missing front nine or uncertain back-nine values into a completed card. |

The public images are external verification inputs only. They are not included in the release. Owner-format OCR qualification still requires an actual screenshot from the owner's simulator with individual hole strokes. The owner’s reported 18-hole totals cannot reconstruct a scorecard.

## Authorization and rollback

Use the Opening Day pull request’s exact head and check the production promotion workflow result passes on that head. The runtime pin in `scripts/production-bundle.py` identifies the reviewed source tree. The branch and PR are pre-deployment. Authorize no deployment on the strength of local test data alone.

1. Use the rehearsal artifact for mobile Safari. Use the existing production shortcut to check the pre-release account and saves. A separate hosted origin cannot certify the production shortcut’s origin-scoped storage.
2. On a phone, open The Tour through Clubhouse. Use a genuine simulator screenshot, compare the draft to the source, complete any missing fields, and confirm. Relaunch and confirm the Tour round appears once in Club Record. Check Caddy settings, a saved Yardage Book note, and a signed-in Caddy reply.
3. After authorization, use the established [promotion procedure](production-promotion.md). Squash the exact approved PR head, verify the resulting Pages deployment, then reopen the installed shortcut and verify saved data at the existing origin.
4. Rollback baseline is Masterpiece `9d2b668c6c0bd460169ed389fa22b41b8f716764`. Revert the one promotion commit via a rollback PR, wait for Pages, and run `python3 scripts/production-bundle.py --verify-rollback` from the Opening Day candidate. Browser storage and Firebase stay in place through either deployment.
