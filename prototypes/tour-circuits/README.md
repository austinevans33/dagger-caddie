# Road to Glory circuit prototype

Run `node --test prototypes/tour-circuits/*.test.mjs`. This branch has no production entry point, storage migration, account changes or Firebase writes.

- Simulator and Premier use scratch-strength fields. Challenger uses 10.0 and Championship uses 5.0 as field-strength baselines.
- A locked edition stores the identified course, tee, rating, slope, par, setup, conditions and fictional round results. Individual potential, dispersion and style shape scores. Simulated totals cannot produce an official handicap.
- Proposed promotion thresholds are two wins in one circuit season, a finalized top-five season with at least three completed events, or a top-three qualifying finish in a field of at least 12. Qualification and deferral preserve historical records. Candidate results need calibration on approved tees and approval of the promotion thresholds before production.
- The outdoor adapter links one completed Dagger Live Round by its canonical scorecard identity. It never creates another card or modifies any ongoing Ghost, All Heart, group or scoring record. A later integration needs verified outdoor competition settings and an explicit correction policy for source-card revisions. The current adapter exercises only exact course/tee identity and scoring. Physical scorecard OCR and source reuse in Club Record and group competitions remain integration work.

The same career can display a unified legacy while grouping edition records and season points by circuit. A promotion changes the outdoor circuit for new entries. An existing entry can be finished in its locked circuit.
