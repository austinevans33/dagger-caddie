# Performance Technology integration

The owner selected concept A. The first integrated slice is Clubhouse, compact navigation, and Live Round, with the score-first ordering from Field Notes. The Invitational entry opens the current saved championship interface. Its interior redesign remains a separate slice.

Production base: `7f836895aa48efda1d60042e87e65281f54da42b`. Production and course coverage are unchanged. This branch carries the Blank Canvas prototypes for comparison. Course selection, score storage, championship persistence, and the original logo asset are retained. Local scoring and check-in mount independently of the network-backed Caddy module.

Verification: 166 Node tests passed. Chromium and WebKit each passed at 375, 390 and 430 CSS pixels with network-backed services blocked. Browser coverage includes Shining Rock Gold check-in, score entry, physical hole navigation, saved-state reload, and Invitational entry. To repeat the browser journey, serve the repository with `python3 -m http.server 8789` and run `node tests/performance-cockpit.capture.mjs chromium` and the same command for `webkit` with Playwright installed.

Next implementation slice: rebuild the Invitational interior and Starter’s Desk around the selected visual language. Keep existing dialog actions and stored trip records. Bind the round view to the existing verified Yardage Book route. Qualify the exact runtime pin and check outdoor contrast on an iPhone before requesting production authorization.
