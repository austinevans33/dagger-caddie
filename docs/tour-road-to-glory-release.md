# Road to Glory solo Tour release

This candidate combines Opening Day, simplified scorecard signing and the flagship Clubhouse and Tour navigation. It retains the two existing solo divisions. Four-circuit progression and Shared Tour ship independently.

## Owner career handoff

A rehearsal career is scoped to the browser and rehearsal site. Download its career JSON in the same browser context where the career was signed. Open the released production Tour and choose **Career backup**, then **Restore career backup**. Restoration validates the document and writes its exact bytes into an empty Tour store after confirmation. Existing production Tour data is never overwritten. Verify that the established career, Founders Open round one and the saved score still appear before adding another result. Archive the downloaded backup privately. Do not resubmit the scorecard to recreate a signed round.

## Authorization and rollback

Use an explicitly authorized PR head and its production promotion results. The proposed base and rollback commit is Masterpiece `9d2b668c6c0bd460169ed389fa22b41b8f716764`. Recheck the base before promotion. Verify the hosted application at its unchanged production origin and retain the original Home Screen shortcut. If necessary, revert the single promotion commit and verify the hosted rollback. Keep saved browser and Firebase data intact.
