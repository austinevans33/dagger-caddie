# Shared Tour closed production pilot

The pilot callable `sharedTourPilot` uses existing Firebase Authentication in `dagger-caddie-money-room`. It can touch only `sharedTourPilotEvents` and the read-only server flag at `sharedTourPilotConfig/control`. Existing client rules deny direct access to both collections. An emulator run checks this against the repository's rules. The deploy workflow targets only this callable and never deploys Firestore rules.

The workflow first runs the policy suite and the Firebase Auth, Functions and Firestore demo emulators, then attempts to reuse the existing production deployment identity. If the repository or provider limits that identity to a different branch or workflow, preserve those conditions. Deployment uses the Cloud Functions v2 API directly because Firebase CLI attempts to enable the unrelated Extensions API. The HTTP endpoint accepts Firebase ID tokens and the callable enforces authentication, the server allowlist and event permissions. The workflow changes only the pilot callable.

The callable starts closed. For a restricted release, a trusted production operator writes `enabled: true` and `memberUids` containing the verified Firebase Auth UIDs of at most 16 approved accounts to the control document. A member still needs an event invitation. Supply only UIDs associated with the intended pilot accounts. Keep the Shared Tour frontend out of the general navigation while qualifying the closed pilot. Verify the deployed callable and an end-to-end invitation with approved accounts before announcing availability.

To disable the pilot, set `enabled: false`. The server checks this document on every authenticated request. That closes access as the change takes effect and leaves scorecards stored for later recovery.

## First production deployment

Backend source commit `8c9ed198771c058e3ff01a0c0b54ad06e37a4401` deployed as revision `sharedtourpilot-00001-vec`. [GitHub Actions](https://github.com/austinevans33/dagger-caddie/actions/runs/49075342508) passed the full emulator run and verified HTTP 401 for a signed-out production request. No activation document was written by the deployment. [PR #176](https://github.com/austinevans33/dagger-caddie/pull/176) contains the separate Pages candidate. Keep publicly linked navigation unchanged for this pilot.

## Activate the first two accounts

1. Look up each approved existing account in [Firebase Authentication](https://console.firebase.google.com/project/dagger-caddie-money-room/authentication/users) using its confirmed sign-in address. Verify that the matching account is enabled and copy only its UID into the control document. Never ask for account passwords or store addresses in Git.
2. Open [Cloud Firestore](https://console.firebase.google.com/project/dagger-caddie-money-room/firestore/databases/-default-/data). Use an operator who already has write access in this project. Set `sharedTourPilotConfig/control` with the Boolean field `enabled` and the array of strings `memberUids`. Keep the flag off until the Pages release is qualified and both participants are available.
3. Enable only those two accounts for the live check. Verify one member can invite the other, each can see the same shared championship, both can recover their membership on a fresh signed-in session, and a signed-in account outside the pilot receives permission denied. Confirm score synchronization using the first genuine eligible scorecards. Keep existing solo records outside the pilot unless members deliberately submit those rounds under the shared rules.
4. If the check fails, set `enabled` back to false. Existing pilot event data remains intact. The production app and solo Tour remain on their existing Firebase rules and scorecard storage.
