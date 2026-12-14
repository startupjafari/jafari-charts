# Contributing to Jafari Charts

Development setup and commands: [DEVELOPMENT.md](DEVELOPMENT.md).

## Branches and releases

| Branch or tag | What it holds               | How it changes                                                                                                                         |
| ------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `develop`     | work under test             | pull requests from short-lived branches (`feat/…`, `fix/…`, `docs/…`, `ci/…`, `chore/…`); CI runs on every pull request and every push |
| `main`        | tested code                 | only pull requests from `develop`, merged when every required CI check is green                                                        |
| tag `vX.Y.Z`  | a release, the final result | tagged on `main`; the Release workflow publishes the packages to npm and the GitHub Release                                            |

- `develop` and `main` cannot be deleted or force-pushed, and `main` accepts changes only
  through a pull request with green CI (GitHub rulesets of the repository).
- Release tags never move and are never deleted: a fix for a release goes through `develop`
  and `main` again and ships as a new patch version.
- Start every change from `develop` and open the pull request into `develop`.
