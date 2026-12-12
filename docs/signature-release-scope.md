# Signature visual release

PR #157 is the visual release. It uses the existing local Ticket Window, Ledger, and qualified Money Room. Shared ticket acceptance and the new score projection are outside this release.

The multiplayer implementation and tests are preserved in draft [PR #158](https://github.com/austinevans33/dagger-caddie/pull/158) at `7e6f554b1b261cf707f76c8ec7c1b31aacac3594`. Its [transition plan](https://github.com/austinevans33/dagger-caddie/blob/7e6f554b1b261cf707f76c8ec7c1b31aacac3594/docs/masterpiece-multiplayer-foundation.md) documents the outstanding staging IAM access, verification of deployed staging rules, and live qualification. No staging deployment of that code is required for the visual release. The bundle references one stylesheet by immutable hash for the contrast correction. The new callable, client and Firestore configuration are outside the public release.

Qualify the exact head using the existing visual and gameplay regression checks. Production and rollback baseline are `8f2ff71e7c7de047508a12c48d3763e66819aff0`. Deployment requires exact owner authorization. Verify the existing Home Screen shortcut and production assets after publishing.
