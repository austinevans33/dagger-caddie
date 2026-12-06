# Kingdom Launch iPhone acceptance

[Promotion PR #124](https://github.com/austinevans33/dagger-caddie/pull/124) points to `2ae7161e69e2e93799182fe522e83a70c4917d46`. Its [production gate](https://github.com/austinevans33/dagger-caddie/actions/runs/46205253530) and [course rehearsal](https://github.com/austinevans33/dagger-caddie/actions/runs/46205253528) passed.

## On your iPhone

1. Open the Dagger shortcut you already use. Confirm your profile and one known saved round are there. Keep the shortcut installed. This checks your account and data on the current live origin.
2. When you receive an approved private rehearsal link, open it on the same iPhone. Open Dagger from the existing shortcut once the rehearsal handoff is active. Check that the app sees your profile and saved round, open Shining Rock Hole 18 on Gold and confirm 389 yards, and play one House Ghost turn. The release operator verifies the candidate's exact served build marker, `bf1152075f6c5f120450c106b480d080a8b5105e`.
3. Reply with the iPhone model, iOS version and either **#124 iPhone pass** or the step that failed. To approve publication after a pass, reply **I authorize promotion of PR #124 at `2ae7161e69e2e93799182fe522e83a70c4917d46`.**

Step 2 is pending. GitHub Pages serves the live branch at the shortcut's origin and offers no configured per-device preview. The GitHub Actions artifact and any separate-domain preview can rehearse features with test data. iOS scopes browser storage to the origin and the installed app context, so the owner-account check still requires the approved original-origin rehearsal. The existing team-operated artifact launcher remains available for diagnostic use in repository history.

## Release operator

- Record the passing installed-shortcut acceptance and the owner's explicit authorization. Confirm Pages is still publishing `main` at the repository root. Check the tested PR head and main base `8a07777e19c26529d1adccbc0296961977e7b3a4`. Requalify if either moves.
- Squash-promote #124 as one revertable commit. Wait for Pages to publish that commit. Run `python3 scripts/production-bundle.py --verify-live` and check that all 18 Shining Rock drawings open at the actual shortcut URL. Record the published commit and URL.
- To roll back, open a rollback PR reverting that single promotion commit. Wait for Pages to publish the rollback commit and run `python3 scripts/production-bundle.py --verify-rollback`. Reopen the original shortcut and confirm recovery. Keep Firebase and browser storage in place.
