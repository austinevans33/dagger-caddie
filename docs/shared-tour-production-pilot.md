# Shared Tour closed production pilot

The pilot callable `sharedTourPilot` uses existing Firebase Authentication in `dagger-caddie-money-room`. It can touch only `sharedTourPilotEvents` and the read-only server flag at `sharedTourPilotConfig/control`. Existing client rules deny direct access to both collections. An emulator run checks this against the repository's rules. The deploy workflow targets only this callable and never deploys Firestore rules.

The workflow first runs the policy suite and the Firebase Auth, Functions and Firestore demo emulators, then attempts to reuse the existing production deployment identity. If the repository or provider limits that identity to a different branch or workflow, preserve those conditions. Deployment uses the Cloud Functions v2 API directly because Firebase CLI attempts to enable the unrelated Extensions API. The HTTP endpoint accepts Firebase ID tokens and the callable enforces authentication, the server allowlist and event permissions. The workflow changes only the pilot callable.

The callable starts closed. For a restricted release, a trusted production operator writes `enabled: true` and `memberUids` containing the verified Firebase Auth UIDs of at most 16 approved accounts to the control document. A member still needs an event invitation. Supply only UIDs associated with the intended pilot accounts. Keep the Shared Tour frontend out of the general navigation while qualifying the closed pilot. Verify the deployed callable and an end-to-end invitation with approved accounts before announcing availability.

To disable the pilot, set `enabled: false`. The server checks this document on every authenticated request. That closes access as the change takes effect and leaves scorecards stored for later recovery.
