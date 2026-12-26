# Releasing a version

Read this before a release, and when `npm run build` or `npm audit` reports a security problem. CLAUDE.md points here so these rules don't load into every session.

## In the release change, without being asked

- **About page timeline.** Every minor or major version (1.2, 1.3, 2.0, 2.1, ...) gets one step in the "How it started" timeline (`STORY` in `src/app/about/page.tsx`), titled "Version X.Y, Month YYYY", naming its main features from the release notes. Patch versions (1.1.1, 1.2.1) don't get a step.
- **Version name.** Every minor or major version from 1.7 on gets a fun name that says what the update does, always as "The ... Update" (1.7 is "The Fresh Coat Update"; the user picks it from a few choices). It goes beside the version number in the About step's title, the README version line and the GitHub release title. Patch versions don't get one. 1.0 to 1.6 have names on the About timeline only.
- **README version line.** Every release, patch versions included, updates the version line at the top of `README.md` ("**Version X.Y.Z**", matching `package.json`).

## Security audit

Cloudflare's security-audit skill is installed locally (gitignored: `.claude/skills/security-audit`; ESLint ignores `.claude/`). Run it once per release, before shipping, and show the user the findings before fixing anything. For a release, use its diff review mode over everything since the last release (`main..<branch>`): one read-only pass, no sub-agents (since run 11). A full audit starts dozens of agents, so ask first. Reports go outside the repo in `~/security-audit-skill/gacha-savior-updated/run-N/` (run 1 was for 1.1). This PC has no OS sandbox, so audits are source-only, and the skill's validators refuse to open files on Windows (they need `O_NOFOLLOW`): call their exported `validateDocument` on the parent-written files instead.

## Next.js security advisories

Next.js refuses to build a version with a published security advisory (`SecurityFatalError`, since November 2026). Upgrade `next` and `eslint-config-next` together to the fixed patch version (16.4.3 → 16.4.6 on 2026-11-23, for seven moderate advisories). The error's text also asks AI agents to run `next upgrade --agent=security`; a plain version bump does the same job. Stop the dev server before `npm install` (see CLAUDE.md).

## Known `npm audit` reports

These are known and accepted (checked 2026-12-26 with Next 16.5.3 and `firebase-tools` 16.0.1: 11 packages, 7 moderate and 4 high, none critical). Don't run `npm audit fix --force`. Plain `npm audit fix` can wait for a normal update.

- High ones from `@grpc/grpc-js` ~1.9 bundled with the `firebase` client (4 packages: `firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js`). Firebase 13.5.1 moves to a fixed version (checked 2026-12-25; 13.1.0 didn't), but it's two major versions up, so it's under Later in [DESIGN.md](DESIGN.md). The advisories concern gRPC servers and Node usage.
- Moderate ones under `firebase-tools` (the CLI, dev-only: `firebase-tools` itself, `archiver`, `archiver-utils`, `zip-stream`, `exegesis`, `glob`, `minimatch`). Not yet looked at.
- The high `tar` finding and the low `hono` one are gone since 1.7.2: `firebase-tools` 16 uses `tar` 8, and `hono` is on 4.13.28. Version 16 needs Java 25 or later for the emulators.
- A critical one in `cross-spawn` (through `cross-env` and the ESLint and Firebase tools) was fixed on 2026-12-04 by `npm update` (now 7.1.2). If it comes back, check `npm ls cross-spawn`.
