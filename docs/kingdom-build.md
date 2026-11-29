# Operation Kingdom Build

## Mission 1 — Release qualification

- Baseline production is `8a07777e19c26529d1adccbc0296961977e7b3a4`.
- PR #108 at `2ef99740821112a33187c419e859e3d4b435ed8c` failed the immutable checkout comparison in Actions run 45732898854 on the founders catalog. Its rehearsal passed.
- PR #109 at `3264fd143bfcd83b75a18d1631c4254a52d5f231` failed the immutable checkout comparison in run 45733214472 on Ghost playback. Run 45733214322 also rejected Ghost changes that fell outside the old narrow HTML/script guard. A follow-on staging test attempted to load Playwright before setup had run.
- The integration branch starts at #109 and applies only the reviewed #108 diff against the common production base. It pins the exact runtime from `227f400e0c358c6abda06f70fa5efa17b6e712dd` using an explicit file list. Both workflows compare complete bytes and continue to protect the existing Firebase project and public bundle. The rehearsal permits the exact starting-hole picker and the original Ghost section while comparing other root HTML against the baseline.
- Before production, confirm green checks on the exact head and tree, verify the on-device rehearsal including saved-round recovery, and obtain explicit owner approval. Production publication remains outside this branch.

## Continuation

| Mission | Candidate and evidence | Remaining acceptance |
| --- | --- | --- |
| 1. Release candidate | [#110](https://github.com/austinevans33/dagger-caddie/pull/110) at `a2a99315f4356d1ef7e137adb18574617bb40a02`. Gate 46102024402 and rehearsal 46102024458 passed. | Qualify the proposed exact final artifact on the installed shortcut using the approved origin-preserving setup, complete the applicable staging and signed-in release checks, and obtain explicit production authorization. |
| 2. Any hole, solo and local wagers | [#111](https://github.com/austinevans33/dagger-caddie/pull/111) at `1212a65904a511b62ad69302106916684f258410`. Gate 46103880671 passed 110 Node, 18 Chromium, 18 WebKit and one legacy staging room test. | [#114](https://github.com/austinevans33/dagger-caddie/pull/114) at `841e98088b418ed969c21cb84ca9e8d7ecf01f48` contains rotated shared order. Live staging rehearsal 46103515559 rejected versioned room creation. Obtain the deployed staging rules through an authorized read, compare with the rules proven in the emulator, and verify host/guest/recovery/settlement on staging. |
| 2B. All Heart | [#112](https://github.com/austinevans33/dagger-caddie/pull/112) at `f2e6f9d9511288c8dd88a97a5affab3c591ab244`. Gate 46104042977 passed 118 Node, 19 Chromium, 19 WebKit and the legacy staging room check. Rehearsal 46104043045 passed. | For shared Dare settlement, bind the existing wager flow to the verified room context. Add exact-hole professional moments only when identity and documented claims can be verified. |
| 3. Course Factory | [#113](https://github.com/austinevans33/dagger-caddie/pull/113) at `39c75f9232df676f875b7d98358a43eeb6826dd3` passed gate 46103164942 and rehearsal 46103164980. [#116](https://github.com/austinevans33/dagger-caddie/pull/116) at `a1d87e8e9a3d6526dabf30e5db3867f42467825c` has 113 local Node passes. | Complete the exact batch-02 and combination CI. Reopen the prior Seven Lakes and Pine Island geometry exceptions separately. |
| 4. Course intelligence | [#115](https://github.com/austinevans33/dagger-caddie/pull/115) at `0efc55a7dad99b8dfe6971dfdadaa8d9b205ad48` tests weather scoping and launch-monitor dispersion. The first full gate attempt passed the Caddy case in both engines and had one WebKit Shining Rock route-load failure. | Confirm whether that failure reproduces, then qualify the exact Caddy change alongside the gameplay stack. Continue the shared shot/wager and weather/Ghost work after the room rehearsal succeeds. |
| 5. Golf Trip Mode | Existing Cup De Diesel Nips design and history. | Resume after shared round and course contracts are stable. |

### Mission 2 gameplay stack

- This stack adds the actual Starter’s Desk starting-hole picker. Solo page navigation and score advancement follow the same play order, including native nine-hole courses.
- An unlocked Ghost starts at the active paper hole by default. It can still be set explicitly. A running match retains its original start and partial history stores it.
- Local wagers retain packed, ordered score rows for backward compatibility. The physical hole is derived from the saved start, including when copying a verified round score. Nassau archives reject unresolved segments.
- Remote shared rooms still use the legacy ordering. An older reachable web client can join a new room and recalculate Skins or Nassau with the old order. Before opting rooms into rotated financial settlement, prove version compatibility and old-client fail-closed behavior in staging. The Firebase rules and projects are untouched by this stack.

### All Heart scorecard stack

- The approved selector, scorecard card styling, receipt builder, Matchbook targets, and Royal Birkdale adaptations come from #73, #81 and #102.
- The original pilot was only on a staging branch, mounted under Games, and restricted to a narrow tee list. This stack hosts the same challenge presentation next to the official scoring controls, using local official scorecards independently of artwork.
- Offers and acceptance persist by round and physical hole. The production draw is fixed per round and hole. Unit tests force eligible types through an injected draw, and the isolated browser case uses a qualifying Verdae round fixture. There is no production force switch.
- The natural test observed 248 offers in 196 of 240 complete Shining Rock rounds. The cap is two offers and four intervening holes, in played order. No synthetic wager or payout is created.
- Exact-hole Legend rendering requires a verified fact at a published course; the delivered natural Legend source is the Birkdale adaptation. The shared-room Dare-to-Ticket Window still needs authenticated, synchronized room context before it can be enabled.

### North Carolina batch 01

Run `node scripts/kingdom-course-preflight.mjs the-woods-whispering-pines-nc mill-creek-mebane-nc hillandale-durham-nc neuse-clayton-nc`. The command runs the current production course catalog, pinned-art loader and Ghost simulator. An unavailable or incomplete drawing stays visible in the result without stopping other courses.

| Course | Club card checked | Full drawings | Partial drawings | Scorecard Ghost |
| --- | --- | ---: | ---: | --- |
| The Woods, Whispering Pines | Club PDF byte-identical to the prior pin, official HTML re-fetched | 18 | 0 | Yes |
| Mill Creek, Mebane | Both club card images byte-identical to the prior pins | 17 | 1 (Hole 17) | Yes |
| Hillandale, Durham | Club image byte-identical to the prior pin | 18 | 0 | Yes |
| Neuse, Clayton | Club image byte-identical to the prior pin | 0 | 0 | Yes |

The first three maps are exact original Course Factory review blobs from `5b98d3a`. Their SHA-256 digests are checked again by the batch regression. The Woods catalog pins the unaffected club PDF while retaining the refreshed HTML location. Neuse carries the clean scorecard-only record from `81f76d4`. Its lack of verified geometry does not block scoring or Ghost.

Full candidate preflight across the curated catalog found 38 courses and 38 scorecard/Ghost-ready courses, 23 with at least one full drawing, and 15 with all holes fully drawn. These are runtime preflight counts. End-to-end and release qualification are tracked separately in CI. OpenGolfAPI listings are outside these counts.

The next acquisition pass should reopen the prior Seven Lakes review and Pine Island proof before requesting new geometry. Mill Creek No. 17 can keep verified tee, green and routing while its fairway remains omitted.

### North Carolina batch 02

Recovered previously researched course files from `c32c77e` after re-fetching and matching the original club scorecard bytes. Greensboro National, 12 Oaks, Hope Valley and Country Hills join the scorecard and House Ghost catalogs. The original OSM drawings are retained byte-for-byte. Greensboro National 16, 12 Oaks 11 and Hope Valley 14 remain partial. Country Hills has all 18 complete drawing records.

With this batch the runtime preflight reports 42 discovered, 42 scorecard-ready, 27 with drawings, 42 Ghost-ready and 16 with complete drawing preflight. Full course-by-course gameplay verification and geometries for the other 26 are distinct from those counts.
### North Carolina batch 03

Seven Lakes and Pine Island use their official scorecards while geometry remains under review. The Seven Lakes page changed bytes, so the acquisition pass matched both nines, every tee, all totals, pars and handicap rows against the previous transcription. The Pine Island official PDF matches the earlier byte pin. Seven Lakes Hole 16 has an identifiable forward tee, while the longer markers remain unresolved. Pine Island's prior map review reports route and par assignment conflicts on holes 2, 3, 4 and 7. These exceptions hold back geometry. Both courses can score and simulate House Ghost from their published cards.

The candidate preflight now finds 44 verified scorecards and Ghost profiles, 27 courses with drawings, and 16 fully drawn. Coverage counts are separate from full gameplay or production release acceptance.

### Kingdom II integration

This candidate takes the exact Seven Lakes and Pine Island catalog, the sourced Sawgrass Legend and the independently qualified measured-shot work after PR #117. It preserves the any-hole Starter's Desk picker and merges its weather call with the exact round identity. The combined candidate excludes the versioned shared-room changes until the deployed staging policy can be reconciled. See kingdom-checkpoint.md for exact prior builds, rollback and manual steps.

### Kingdom II North Carolina batch and resumable review

Carolina Colours joins as a verified scorecard-only course. Both club scorecard images are byte-identical to the earlier transcription sources. The full candidate preflight now reports 45 discovered, scorecard-ready and Ghost-ready, 27 with drawings and 16 with complete drawings. North Carolina accounts for 22 scorecard/Ghost-ready, 15 with drawings and 10 with complete drawings.

Run `node scripts/kingdom-course-preflight.mjs --region NC --checkpoint /tmp/dagger-nc-review.json`. On retry this reuses each completed course after checking the exact bundled runtime and course list. The result lists the physical holes that remain partial, unavailable or scorecard-only without blocking the other courses. Treat a checkpoint from a different candidate as a different run.

### November 28 geometry review

Re-ran the existing independent-assignment and typed OSM importer against fresh OpenStreetMap extracts. Seven Lakes had 18 unique mapped routes whose pars match the club card and 18 boundary-checked tee and green endpoints. Hole 7 has no unambiguous fairway, so it remains partial. Hole 16 uses the identified forward pad supported by the prior NC OneMap and USGS NAIP review. The book and Ghost disclose reference geometry, display the selected club-card yardage independently, and draw no inferred back tees. The Gold card is the runtime geometry audit reference only. Raw OSM extract SHA-256: `a3de869208dfd8d7d073fe68531780c3dbe54fda84f4dba1c2e4b517ced9cc01`.

Neuse stays scorecard-only. Seventeen routes and endpoints passed the boundary review; the current Hole 8 line leaves the mapped boundary for 14.3 yards even after the three-meter tolerance. Its endpoint ways are 756778773 and 756778783. The test preserves the boundary guard while a club or aerial source corroborates the line. Raw SHA-256: `559436c54b53fdbe9f616ade68aef8b5432cdc79a873bc1eb0eeb9c8354c01fc`.

Pine Island stays scorecard-only. The fresh route tags still conflict with the official card at 2, 3, 4 and 7, and the distance audit rejects all supported audit tees. Raw SHA-256: `613c267041bd2e3a30216034de5da4d99e582a0a5a45a119d64c37ca9487ba4b`.

With Seven Lakes, the candidate has 45 scorecards and Ghost profiles, 28 with drawings including 12 partially complete, and 16 fully drawn. Counts describe preflight coverage.

### Raleigh intake follow-up

Restored the pinned official scorecard cache and transcription CLI from the earlier Course Factory work. Ran both against Lonnie Poole's official HTML. Six tee rows matched every printed nine-hole subtotal and total and now load into the scorecard and original Ghost. The Gray back-nine values sum to 2,804 while the printed subtotal is 2,795. Gray stays out of the selector until the club confirms the correction. Geometry remains scorecard-only. The source pin and exception are in `docs/course-factory/nc-raleigh-intake.json`.

### Permanent Course Factory intake lane

The initial import records five named OpenStreetMap features from actual regional samples in NC, SC, GA, FL and MA. Each observation has its immutable upstream element ID, regional source URL and snapshot SHA-256. Exact reviewed geometry IDs can link to a catalog course. Name similarities queue human review and never earn a scorecard or geometry status.

Run `node scripts/kingdom-course-preflight.mjs --checkpoint /tmp/dagger-course-preflight.json > /tmp/dagger-course-readiness.json`, then `node scripts/course-factory-inventory.mjs --inventory docs/course-factory/us-inventory.json --preflight /tmp/dagger-course-readiness.json`. To fill an additional partition, pass its verified OSM JSON file, raw SHA-256, official API URL, region and state. The saved database resumes by exact source pin, and repeated overlapping observations do not become new courses. OpenStreetMap observations are © OpenStreetMap contributors, ODbL 1.0.

The read-only regional intake workflow validates the inventory in pull requests. If approved for the default branch, its weekly schedule refreshes source clips and writes a review artifact. It has no publication privileges. The initial 46 scorecard/Ghost-ready, 12 partially mapped and 16 fully mapped courses are catalog coverage on the #122 lane. Per-course release qualification is a separate evidence field. The seed is a sample rather than a national count.

Large state imports use `scripts/course-factory-extract.py` with `osmium==4.2.0`. Give it an official Geofabrik state PBF path, source URL and independently captured file SHA-256. It removes all geometry and non-course features from the discovery output, so the inventory does not need to load a whole state file. Pass the resulting compact JSON plus its own SHA-256 and the same official URL to the inventory CLI. Geometry qualification stays in the separate hole review pipeline. The weekly job only refetches the bounded API clips, so it does not download an entire state's map on every run.

### Current mapping exceptions from fresh NC extracts

Lonnie Poole's current OSM boundary `way/430436305` yielded 18 routes and greens, 16 independent tee assignments and 16 unambiguous fairways through the existing review pipeline. Holes 4 and 6 share tee polygon `1372698339`, and fairway assignment is unresolved on 3 and 6. Raw extract SHA-256 `a528f5dc4c5582dc9247534e2cde15038d00f59992b6b061c042649c02e5f6e1`.

Carolina Colours boundary `relation/21911975` yielded 18 routes and tee/green assignments with 17 unambiguous fairways. Hole 16's fairway is unresolved and the mapped Hole 7 par disagrees with the club scorecard. Raw extract SHA-256 `0bbd9bf7483c5e833ba8126a2ecd6714050324e15baaf8363de1722fe141a05e`. Both courses stay scorecard-only pending independent assignment review. Existing Neuse and Pine Island exceptions remain in the checkpoint.

The first statewide intake processed the actual Massachusetts Geofabrik extract dated 2026-11-27. The 312,175,957-byte PBF was hashed before streaming and reduced to 358 named golf-course OSM features without keeping the raw map in Git. Across all partitions, deduplication by source identity leaves 362 features, three exact catalog links and 12 identity-review entries. These are source features and aliases, so this figure is not a count of distinct verified courses. The curated catalog stays at 46 scorecard/Ghost-ready, 12 partially mapped and 16 fully mapped.

The report records three individual qualification evidence entries for the previously tested Shining Rock, Seven Lakes and Verdae outcomes. Each carries the exact #120 release candidate and main-target workflow URL. This evidence is historical for its recorded head and only counted if current preflight still agrees on mapping status and Ghost readiness. The count does not indicate production deployment.

The second statewide intake ran against the dated 2026-11-27 North Carolina Geofabrik extract. Its SHA-256 is `023c703c9fef728ef34c69aa58cd661db0e66a7746788ab6091a9f7fe47190c9`. This added 407 NC named source features, including the prior Raleigh observation, to bring the nationwide seed to 768 distinct source IDs. There are 19 exact catalog links and 33 identity reviews in the queue. Scorecard, Ghost and mapping counts did not change from processing discovery-only records. North Carolina's existing curated lane contains 23 scorecard/Ghost-ready courses, six partially mapped and ten fully mapped.
