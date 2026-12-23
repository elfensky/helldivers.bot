# Contributing to Helldivers Bot

## Branching Strategy

Helldivers Bot uses a **simplified Git Flow** model:

```
main ──────●────────●────────●──── (tagged releases, production)
            \      ↑          ↑
             \   merge    hotfix/*
              \  /
develop ──────●──●──●──●──●──── (staging auto-deploy)
               \   ↑     \
              feature/*  bugfix/*
```

| Branch            | Created from | Merges to          | Lifetime               |
| ----------------- | ------------ | ------------------ | ---------------------- |
| `main`            | —            | —                  | Permanent (production) |
| `develop`         | —            | —                  | Permanent (staging)    |
| `feature/<desc>`  | `develop`    | `develop`          | Days (max 1-2 weeks)   |
| `bugfix/<desc>`   | `develop`    | `develop`          | Days                   |
| `hotfix/<semver>` | `main`       | `main` + `develop` | Hours                  |

### Branch Naming

- `feature/<short-desc>` — e.g., `feature/war-event-tracking`
- `bugfix/<short-desc>` — e.g., `bugfix/s159-statistics`
- `hotfix/<semver>` — e.g., `hotfix/0.16.1`
- `chore/<short-desc>` — e.g., `chore/upgrade-prisma`

## Workflow

Every change — feature, bugfix or chore — lands on `develop` by a PR from its own session
worktree. The main checkout stays on `develop` and only ever pulls. The full rule lives in the
developer handbook (`~/vault/knowledge/developer/developer.md`), chapter
`~/vault/knowledge/developer/stack/git-and-prs.md` § Worktrees.

1. Create a worktree + branch from `origin/develop`
2. Make changes, commit with conventional commits (`feat:`, `fix:`, `chore:`), add a note under `## Unreleased` in `CHANGELOG.md` ([format](#changelog-format)); no version bump
3. Push and open a pull request to `develop`
4. Rebase-merge when CI passes (`gh pr merge --rebase`; GitHub deletes the branch)
5. Changes deploy to staging

## Changelog format

The [/changelog](https://helldivers.bot/changelog) page shows the plain notes of `CHANGELOG.md`, so
each version has two parts:

```markdown
## 1.2.3 - 2026-12-31

One sentence about the version. Optional, for a version with several notes.

- **New:** Something that a visitor can do or see now.
- **Better:** Something that works or looks better.
- **Fixed:** Something that was wrong. Say what the visitor saw before.

<details>
<summary>Technical notes</summary>

### Changed

- The notes for developers: files, reasons, issue numbers.

</details>
```

Write a plain note only for a change that a visitor or an API user can notice, in everyday words and
without file names. A version without such a change says `No change that a visitor sees.` A unit test
(`src/features/changelog/parseChangelog.test.mjs`) fails on another format.

## Release Process

1. Cut the version: a PR into `develop` that bumps `"version"` in `package.json` and moves the
   `## Unreleased` notes in `CHANGELOG.md` into a new `## X.Y.Z - YYYY-MM-DD` section. Rebase-merge it like any
   work PR.
2. PR `develop` → `main` (merge commit). `Check: Version Bump` fails if the version equals `main`'s.
3. Tag `vX.Y.Z` on the merge commit and push the tag. The tag triggers the production Docker build.

There is no merge-back into `develop`. Full rules: [AGENTS.md § Branches](AGENTS.md#branches) and
§ This repo's own rules, "The version cut".

## Hotfix Process

1. Worktree on `hotfix/<semver>` from `origin/main`
2. Fix, commit with tests, bump `"version"` and add its `## X.Y.Z - YYYY-MM-DD` notes in `CHANGELOG.md`
3. PR to `main`, merge
4. Tag and push (triggers production build)
5. Bring the fix to `develop` through its own PR (cherry-pick onto a branch from `develop`)

## Versioning

Semantic versioning with `v` prefix (`vMAJOR.MINOR.PATCH`):

- **Major**: Breaking API changes, Next.js major upgrade
- **Minor**: New features, pages, API endpoints
- **Patch**: Bug fixes, dependency updates

**Important:** Always use `v` prefix on tags (e.g., `v0.16.1`, not `0.16.1`).

## Commit Messages

Use conventional commits:

```
feat: add war event tracking
fix: correct the S159 statistics jump
chore: upgrade prisma to 7.10
refactor: extract the live map state computation
```

## CI/CD

| Event                                     | Action                                         |
| ----------------------------------------- | ---------------------------------------------- |
| `Check: CI` passes on a push to `develop` | Build + deploy staging Docker image            |
| Tag `v*.*.*`                              | Build production Docker images (app + migrate) |
