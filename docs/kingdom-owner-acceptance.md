# Accept Kingdom Launch on iPhone

**The release candidate is PR #120 at `2ae7161e69e2e93799182fe522e83a70c4917d46`.** Its production gate and live staging rehearsal passed. [Promotion PR #124](https://github.com/austinevans33/dagger-caddie/pull/124) targets main with the identical candidate bytes. Keep the existing shortcut installed.

## Open the private rehearsal

1. On a computer signed into your GitHub account, download the [rehearsal ZIP](https://github.com/austinevans33/dagger-caddie/actions/runs/46140448581/artifacts/15261732613) and the [rehearsal launcher](../scripts/kingdom-launch-rehearsal.py). Leave the ZIP unopened. If GitHub shows the script as text, use **Download raw file**.
2. On that computer run `python3 kingdom-launch-rehearsal.py production-root-rehearsal.zip` from the download folder. Rename the ZIP in the command if your browser used a different name. The launcher checks the exact qualified content and shows the local address.
3. If the computer and iPhone are on the same private Tailscale network, run `tailscale serve --bg 8766` in a second terminal. In iPhone Safari open the printed HTTPS address with `/dagger-caddie/` appended. Use **Share → Add to Home Screen**, call it **Dagger Rehearsal**, and open it from the Home Screen. To close private access, run `tailscale serve --https=443 off` if port 443 was used for this rehearsal, then stop the launcher.

For desktop rehearsal use `http://127.0.0.1:8766/dagger-caddie/`. The private rehearsal is a separate browser origin with synthetic data and production service connections blocked. Keep any existing Tailscale Serve configuration intact and use an unused HTTPS port if necessary. Do not use Tailscale Funnel.

## Quick owner pass

| Open | Check once |
| --- | --- |
| Current installed shortcut | Open the live shortcut and confirm your profile and saved round are visible. Export an app backup. |
| Dagger Rehearsal | Start Shining Rock on Hole 17. Score 17 and 18, close the rehearsal, reopen it, and confirm Hole 1 and the two scores persisted. |
| Yardage Book, Ghost, and local wagers | Open Hole 18 on the Gold card and look for the 389-yard scorecard distance and forward/back reference distinction. Watch a Ghost shot and start a local test ticket. Stop before recording a real wager. |
| All Heart and Club Record | Accept an eligible challenge if one appears and finish the hole. The automated mobile rounds already checked natural offers, dismissal, recovery, and receipts, so skip this step if there is no offer. |
| Money Room | The two-session staging check already verified invite, guest synchronization, corrections, and archive settlement. If you have an existing designated room, check that it opens from the original installed shortcut. |
| AI Caddy | Confirm your signed-in Caddy returns one reply on the original installed shortcut. The separate rehearsal checks the local Yardage Book handoff with service connections blocked. |

The standalone rehearsal and existing-shortcut checks cover different origins. The repository release gate also requires an approved device-scoped, origin-preserving rehearsal of the candidate with the actual shortcut and owner test account. This launcher cannot provide that origin. Record that manual acceptance with the release approver.

## Send feedback

Reply in this thread with **iPhone model and iOS**, **step**, and **what happened**. A screenshot is useful if it excludes account details, room invite codes, and wager information. A successful pass can be recorded as **#124 iPhone pass** with your device and iOS version.

## Promote and roll back

- Check the [qualified run](https://github.com/austinevans33/dagger-caddie/actions/runs/46140448581), current main `8a07777e19c26529d1adccbc0296961977e7b3a4`, the exact head and tested checkout `8d3121d1b6d1a6a51ec0d75da34ef05946c87052`, and Pages branch-root and branch-rule settings. The preview ZIP expires December 12, 2026.
- Record the owner acceptance and explicit approval for this exact head. Prepare the main-target promotion using the qualified bytes and verify any main-target checks. Squash it as a single revertable commit. Wait for the Pages deployment and verify the live public bytes with `python3 scripts/production-bundle.py --verify-live`.
- If the shortcut, account, saved play, or Ledger fails, revert the single promotion through a rollback PR, wait for Pages, and run `python3 scripts/production-bundle.py --verify-rollback`. Preserve Firebase and browser storage.

Release approval text after acceptance. **I authorize promotion of PR #124 at `2ae7161e69e2e93799182fe522e83a70c4917d46`.**
