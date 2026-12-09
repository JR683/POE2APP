---
name: release-cut
description: How to cut a POE2APP release: check tests and build pass, roll CHANGELOG Unreleased into a new semantic version, add a BUILD-LOG row, bump the version, and stop for Jerry to commit and push. Use when Jerry or a paste says release, cut a version, ship an update or bump the version.
triggers: [release, version, bump, changelog, ship, update, build log]
---
# release-cut

Run only when a paste or Jerry asks for a release. Work from D:\PROJECTS\POE2APP. PowerShell 5: use ; not &&. Never commit, push, tag or deploy; Jerry does that.

1. Read CHANGELOG.md. If Unreleased is empty, stop and say there is nothing to release.
2. Choose the version (semantic): patch (x.y.Z) for fixes only, minor (x.Y.0) for new features, major (X.0.0) only when Jerry says so (for example the 1.0 launch). Tell Jerry the number and why.
3. From app\ run npm run typecheck; npm run test:run; npm run build. If any fail, stop, report the error, and do not change versions or logs. A failed build still gets one BUILD-LOG row with result FAIL and the first error line, no version change.
4. If app\scripts\release.mjs exists, run from app\: node scripts\release.mjs <version> (add --dry first to preview). Then run npm run build again so the app shows the new version, and replace PENDING in the new BUILD-LOG row with the real result. It bumps package.json, moves Unreleased under "## [<version>] - <date>", and appends a BUILD-LOG row with result PENDING. If the script does not exist yet, do those four edits by hand with edit_file anchors.
5. BUILD-LOG row: version, date (America/New_York, YYYY-MM-DD), one-line summary, the exact build command, result "PASS" with the build size or test count, and who ran it.
6. Check that app\public\version.json (or the build output) shows the new version and that the What's new view lists the new entry.
7. Report: version, test count, build result, files changed, and the exact git commands Jerry can run (commit message "Release v<version>" and tag v<version>). Do not run them.
Never edit old released entries. Never skip the BUILD-LOG row.