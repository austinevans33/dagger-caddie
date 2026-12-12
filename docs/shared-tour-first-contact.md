# Shared Tour First Contact

Shared Simulator Tour uses the member's existing Firebase Auth UID. The callable is the only entry point for shared membership, invitations, signed cards, corrections, withdrawal and results. All records are kept under `sharedTourEvents`. The existing Firestore rules grant no client access to that collection. No Rules, Money Room, Ledger, Caddy or solo Tour deployment is needed to qualify the callable.

## Staging

The staging workflow targets only `dagger-country-club-staging` and only the `sharedTour` callable. Configure the `shared-tour-staging` GitHub environment with `SHARED_TOUR_STAGING_WORKLOAD_IDENTITY_PROVIDER` and `SHARED_TOUR_STAGING_DEPLOY_SERVICE_ACCOUNT`, with a staging-project deployment identity. Use an authorized IAM operator if these variables or workload federation service account permissions are unavailable.

Configure staging-only Director, Guest and Outsider test account email/password secrets on that environment. The workflow runs the real callable and Firestore REST rehearsal after deployment.

Use the same candidate files for the browser rehearsal with the existing public staging Firebase config substituted in the staging artifact only. Sign in as two separate non-anonymous staging members. Create an event, pass a one-use URL, join, sign from each browser, compare both leaderboards and verify recovery in a fresh browser context. Ensure an uninvited account cannot read or join, direct Firestore reads and writes are denied, and immediate retries and concurrent score requests produce one result. Test correction within the accepted window and verify that final standings survive the deadline and subsequent reconnects. Keep staging and production accounts, configuration and deployments separate.

Simulator conditions are locked and the member attests to them at signing. Image extraction runs in the browser. The service checks entered conditions, dates, windows and totals. It does not independently verify that a physical simulator used the asserted settings. The initial release supports two-round gross events on one simulator platform. The director can start a successor after an edition is final. Successors inherit the original invitation cohort. Season standings aggregate finalized editions for that same cohort.

## Production

The owner authorized Signature Field separately. Shared Tour requires separate authorization after the staging evidence is complete. Deploy only the new callable with `firebase.shared-tour.json` to the production Firebase project, then release the qualified Pages client and verify it with two production accounts. For rollback, remove the Pages entry point by reverting the release and retain shared records. Do not delete the collection or redeploy unrelated functions.
