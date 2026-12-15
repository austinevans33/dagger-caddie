# Dagger Tour implementation roadmap

Production reference is Masterpiece `9d2b668c6c0bd460169ed389fa22b41b8f716764`. The solo Tour is a separate candidate. PR #158 remains isolated.

## Solo career

The member can enter eighteen gross hole scores or import a two-column `hole,strokes` CSV. Submission records a single scorecard that drives the live leaderboard, season standings, championships and the Tour statistics in Club Record. Each event locks the selected course, tees, mulligan rules, putting method and simulator configuration. Simulator and outdoor standings are separate. Gross scores do not require verified course geometry or published tee ratings. Fictional round scores are generated deterministically and stored at event entry, independent of strokes submitted by the member, and are not claims about a verified golf course.

The calendar follows the owner's ten named championships. The regular solo events play two rounds. Majors and the Crown Final play four rounds with a top-30-and-ties cut. Rules and divisions are explicit. This provisional solo format has shared places for ties. The President’s Cup is listed as a team event and awaits a team format. Season year and division identify replayable calendars.

The local career uses one versioned storage record with stable event keys and immutable round ordering. Correction replaces the latest card with an audit copy of its earlier value. Storage is device-local and duplicate detection uses the division, course, tees, date and all eighteen hole scores. Do not present this storage as a synchronized membership account.

## Inaugural Season candidate

The simulator round desk accepts PNG, JPEG and WebP screenshots. Recognition runs in a browser worker after downloading a pinned OCR engine and English model. The screenshot and recognized text are available during review. Only recognized explicit labels and ordered hole rows are suggested. Unreadable, unrecognized and conflicting fields require member review. Optional confirmed metrics follow the existing card and correction audit. Manual and CSV entry remain available. Vendor support requires real sample files and device qualification.

The Gazette follows the selected championship and shows season progress. Its first presentation uses existing Dagger artwork. Trophy cards derive from career victories, and the season awards identify the points champion with wins as the tiebreaker. Custom championship artwork, distinct trophies and fictional professional portraits remain separate art work.

## Next increments

1. Qualify the solo release on supported browsers and a real simulator export. Provide explicit import adapters with reviewed sample files, real screenshot layouts, backup and restore, and actual round acceptance on the installed shortcut. Keep the generic CSV contract separate from vendor support claims.
2. Build championship art and traditions, original engraved portraits for the 59 fictional professionals, career histories, rivalries, expanded Gazette, season awards and championship trophies. Replace provisional gross-only policies with published event policies and net only when documented rating, slope and allowance data support it.
3. Add President’s Cup team rules, event eligibility, season-ending field criteria, signed-in identity binding and shared authority only through a separately verified backend. Shared qualification remains independent of solo availability.

The AI Caddy and legacy consolidation are tracked independently. Release through the established Pages qualification and exact owner authorization steps after the candidate is reviewed.

## Expeditionary simulator compatibility

Record the launch monitor and simulator software separately. Garmin Approach R10
is supported with Home Tee Hero, E6 Connect, Awesome Golf and GSPro on compatible
setups. Use Other for manual entry from other simulator software. Reuse confirmed
setups for home and travel. Screen captures use scorecard review and manual
correction. Garmin-specific screenshot layouts still need original samples.

Ordinary rounds and solo championships can be signed locally. Open the Tour
online once on each device to cache the scorecard screens. Open each Shared Tour
championship online before travel to make its scorecard available offline. A
signed offline submission is kept on that device with a stable request ID.
Shared Tour retries while the page is open or after the member reopens it and
authenticates. The leaderboard advances when the server accepts the round.

A hardware change leaves competition eligibility unchanged. Solo software
changes require confirmation of the same layout, tees and playing conditions.
Shared championships can opt into compatible software at creation while keeping
course, tees, putting and mulligan rules locked. Keep the existing Simulator
Handicap groups for materially different putting rules. A one-time account link
lets confirmed Shared Tour scores contribute to the device’s Club Record and
Simulator Handicap with duplicate detection across local cards.
