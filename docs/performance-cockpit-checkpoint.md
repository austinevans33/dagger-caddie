# Performance Technology integration

The owner selected concept A. The first integrated slice is Clubhouse, compact navigation, and Live Round, with the score-first ordering from Field Notes. The Invitational entry opens the current saved championship interface. Its interior redesign remains a separate slice.

Production base: `7f836895aa48efda1d60042e87e65281f54da42b`. Production and course coverage are unchanged. This branch carries the Blank Canvas prototypes for comparison. Course selection, score storage, championship persistence, and the original logo asset are retained. Local scoring and check-in mount independently of the network-backed Caddy module.

Verification: 166 Node tests passed. Chromium and WebKit each passed at 375, 390 and 430 CSS pixels with network-backed services blocked. Browser coverage includes Shining Rock Gold check-in, score entry, physical hole navigation, saved-state reload, and Invitational entry. To repeat the browser journey, serve the repository with `python3 -m http.server 8789` and run `node tests/performance-cockpit.capture.mjs chromium` and the same command for `webkit` with Playwright installed.

Next implementation slice: rebuild the Invitational interior and Starter’s Desk around the selected visual language. Keep existing dialog actions and stored trip records. Bind the round view to the existing verified Yardage Book route. Qualify the exact runtime pin and check outdoor contrast on an iPhone before requesting production authorization.

## Ascendancy

Draft PR #140 extends Performance Technology to the Starter's Desk and Invitational itinerary review. Live Round derives score to par from the existing score summary and omits the figure if a scored hole has no verified par. Trip Architect retains valid date assignments around published course closures. The standalone prototypes remain on the Blank Canvas branch and are excluded from this release candidate.

167 Node tests passed. Both Chromium and WebKit passed at 375, 390 and 430 CSS pixels with external network traffic blocked, including scoring, correction, reload recovery and generation of both eligible July 2027 Pinehurst itinerary options. No course coverage, backend configuration or production deployment changed.

The previous PR #140 head passed Caddy and course safety and Royal Standard visual acceptance. Production promotion failed on the immutable runtime comparison and the Shining Rock rehearsal rejected root markup changes. The next operation is to qualify the reviewed runtime bytes and exact root delta, then check the successor workflows before considering release.

The reviewed runtime source is `d710ca9700df522ef31a36adfb8e5d71f1f8d970`. The candidate now pins that exact runtime and requires the exact reviewed root revision from the Renaissance baseline. The legacy course rehearsal protections remain in place for other root revisions. Local immutable-bundle comparison, Shining Rock reference validation, and Python promotion tests passed. GitHub Actions and production authorization are still required. The rollback reference for release preparation is the verified Renaissance tree above.
