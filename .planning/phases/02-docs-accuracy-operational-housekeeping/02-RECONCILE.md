# Phase 2: reconciliation with the repository (2026-11-30)

Checked against `origin/develop` c59e29ec on 2026-11-30.

## Repository state

| Item | Value | Source |
|---|---|---|
| develop head | c59e29ec, `"version": "0.99.0"` | `git log`, `package.json` |
| Newest tag | v0.99.0 (release PR #684, merge commit c139d9af) | `git tag --sort=-v:refname` |
| Production | 0.99.0; `deploy/production` pins `ghcr.io/elfensky/helldiversbot:v0.99.0` | `/api/h1/live` `data.appVersion`; `git show origin/deploy/production:deploy/production/compose.yaml` |
| Staging | 0.99.0-dev.b3fa744 | `/api/h1/live` on staging |
| Release 0.99.1 | Not cut. No tag | `git tag` |

## Where the records come from

- The Phase 2 re-plan (2026-11-14) and its execution records were on branch `chore/plan-phase-2` (PR #669, head 4c38827a). They were not on develop.
- This branch carries the same 71 commits, cherry-picked unchanged. Its `.planning/` is `chore/plan-phase-2` plus this reconciliation.
- Before this, develop held the plan set of 2026-11-02. That set was written for a v0.95.7 release and a manual production pull. The re-plan replaces it: 02-01 stays as `status: superseded` (D-29); 02-02 to 02-12 are the re-planned versions, each with a SUMMARY.
- Production has no manual pull step. A `v*.*.*` tag runs Build: Release, `Pin Production` pins the tag in `deploy/production`, and Arcane Git Sync deploys it. Releases 0.98.1 and 0.99.0 went live this way (`02-RELEASE-RECORD.md`).

## Where each finished plan landed

Each PR below is merged. Each merge commit is on develop, except the two release PRs, which are on main. Checked with `gh pr view` and `git merge-base --is-ancestor` on 2026-11-30.

| Plan | Landed | Evidence |
|---|---|---|
| 02-01 | Superseded by 02-13 (D-29). Never ran | `02-01-PLAN.md` (`status: superseded`) |
| 02-13 | Release 0.98.1: cut PR #656 (9e539e56), release PR #657 (b0cfaad8, main), tag v0.98.1, live 2026-11-15 | `02-RELEASE-RECORD.md` § Release 1 |
| 02-04 | Season 161 seed, PR #642 (6812b2b3). #501 closed. Gaps issue #658 open | `02-04-SUMMARY.md` |
| 02-03 | Commit 5a1e8d71 (`docs/roadmap.md` deleted, 2026-11-02) | `02-03-SUMMARY.md` |
| 02-14 | Staging DSN, PR #659 (5a9f7559) | `02-14-SUMMARY.md` |
| 02-10 | Sourcemap strip, PR #660 (ca7e661c). Issue #661 closed | `02-10-SUMMARY.md`, `02-SOURCEMAP-MEASUREMENT.md` |
| 02-09 | No code. Staging event HELLDIVERSBOT-7D symbolicated; D-15 (1) and (2) on #502 | `02-SYMBOLICATION-PROOF.md` |
| 02-02 | AGENTS.md lease facts, PR #664 (ca86b456) | `02-02-SUMMARY.md` |
| 02-05 | Rendered-diagram pages, PR #665 (c46001d0) | `02-05-SUMMARY.md` |
| 02-06 | Data-flow page and fence check, PR #666 (810197fc) | `02-06-SUMMARY.md` |
| 02-15 | No code. Staging render of the three diagram pages | `02-MERMAID-RENDER.md` |
| 02-07 | Database and testing pages, PR #667 (0690b65f) | `02-07-SUMMARY.md` |
| 02-08 | Infrastructure page, PR #668 (acecf2b7) | `02-08-SUMMARY.md` |
| 02-11 | Release 0.99.0: cut PR #682 (96e34c95), notes PR #683 (d2f6f537), release PR #684 (c139d9af, main), tag v0.99.0, live 2026-11-15 | `02-RELEASE-RECORD.md` § Release 2 |
| 02-12 | No code. #502 closed on four D-15 steps | `02-PRODUCTION-CHECK.md` |
| 02-16, 02-17, 02-23, 02-24, 02-18, 02-25 | Lane `docs/02-gap-closure`, merged as PR #687 (14 commits, head 67019064). CI-guard issue #686 open | `02-DOCS-PAGE-CHECK.md`, each SUMMARY |
| 02-19 | PR #687 (rebase-merged 2026-11-15) | `02-19-SUMMARY.md` |
| 02-20 | No code. Staging render on 0.99.0-dev.6701906; review record `open: 0` | `02-MERMAID-RENDER.md`, `02-REVIEW-DISPOSITION.md` |

## Open plans

**Superseded 2026-12-01:** the freeze lift voids the steps below (freeze announcement, `go 0.99.1`). A re-plan of 02-21 and 02-22 comes first, and the re-planned release needs a new staging render, because the 02-20 render no longer binds (`.planning/STATE.md`).

- **02-21** (release 0.99.1) and **02-22** (production check of 0.99.1). Neither has started.
- Each plan has a `## Who does what` section. It separates the steps a session can do from the steps that need Andrei.
- Andrei's steps: the freeze announcement and `go 0.99.1` at 02-21 Task 2, a rollback decision if a release leg fails, and the 02-22 production render only when no session has a browser tool. No step pulls or restarts anything on the production host.

## develop after the 2026-11-15 freeze

**Superseded 2026-12-01:** Andrei lifted the freeze to merge the open code and dependency PRs. This section describes develop on 2026-11-30 only: the 02-20 staging render no longer binds, and the PR hold below no longer applies (`.planning/STATE.md`).

The freeze (Andrei, 2026-11-15 21:40) holds develop until tag v0.99.1. Two commits landed after it:

- b3fa744e (2026-11-18): `deploy/README.md` and comments in `deploy/staging/compose.yaml` (staging stack name).
- c59e29ec (2026-11-24): `AGENTS.md` and `CONTRIBUTING.md` (GitHub deletes the merged branch).

Neither commit touches `src/app/docs`, `src/shared/components/MermaidDiagram` or `scripts/check-mermaid-fences.mjs`. The D-23 source diff between the 02-20 staging build (6701906) and develop is empty, so the 02-20 staging render still binds. Both commits ship in 0.99.1; Andrei reads them at 02-21 Task 2.

Open PRs that must not merge into develop before the tag: #680 (`fix/sw-registration`, waits by decision), #691, #695 and #696 (Dependabot). A PR merged before R ships in 0.99.1 and breaks D-33 (docs only).

## Read-only pre-check at develop c59e29ec (2026-11-30)

This is not the 02-21 Task 1 record. Task 1 runs again at its own R.

| Check | Result |
|---|---|
| 02-21 release gate (first Task 1 verify) | Exit 0. Staging build 0.99.0-dev.6701906 contains merge 67019064 |
| Sweeps 1 and 2 (`git grep` at c59e29ec) | 0 hits |
| Sweep 3 | 0 hits |
| AGENTS sweep | 0 hits |
| `node scripts/check-mermaid-fences.mjs` | `checked 14 fences in 16 files` |
| `docsRetiredStrings` and `mermaidFences` tests | 4 passed |
| Cut rule | `## Unreleased` has no `### Added`, so the cut is a patch: 0.99.1, as D-33 |
