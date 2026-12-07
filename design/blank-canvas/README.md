# Blank Canvas design checkpoint

Base is production main at `7f836895aa48efda1d60042e87e65281f54da42b` (Renaissance, PR #139). The design comparison lives only on `design/blank-canvas`. No production files or course inventory changed.

Open `/design/blank-canvas/?concept=performance`, `?concept=luxury` or `?concept=wildcard` from a local HTTP server rooted at the repository. The three prototypes use their own presentation structure, read the existing King's Grant scorecard and map, and use the same Pinehurst output from Trip Architect. Scores stay in memory for this preview. Existing accounts, rounds, and backend are never accessed.

Chromium and headless WebKit interaction checks passed at 375, 390, and 430 CSS pixels. The branch workflow can capture all nine screens in Chromium and WebKit and checks viewport overflow, intact images, score changes, hole changes, and itinerary selection.

For rollout, wait for the owner to select the creative direction. Performance Technology is recommended. Start by binding its Clubhouse and Round presentation to the existing recovery, scorecard, and round context interfaces. Keep the live release and production rollback history intact.

Independent functional branch: `fix/trip-maintenance-order` at `0b2651ddecf2a6ff47cd9d96427746e3ae655687` keeps both eligible Pinehurst options when one course only fits before a published closure. All 167 Node tests passed on that branch. It remains outside production and requires immutable successor qualification before release. No scorecard or geometry was added during this checkpoint.
