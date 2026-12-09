# Agent Guidelines

- At the start of a session, read all ADR files in [`docs/adr/`](docs/adr/) once, and follow their decisions.
- Everything in the repository is in English only: code, docs, commits, fixtures and snapshots.
- For TypeScript navigation and diagnostics, use `pnpm lsp-ts` first. Use `refs` for callers and references, `def` for definitions, `symbol` for symbol lookup, and `diag` for diagnostics in changed files. Use `rg` for literal text searches, or for symbol navigation if the LSP command fails or returns incomplete results.
- Never commit to `main`. Branch as `<type>/<short-description>`.
- PRs are squash-merged, so the PR title becomes the commit on `main`. It must follow the commit rules: `<type>: <short-description>`.
- Do not add `Co-Authored-By` or other trailers to commits.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `artartykov/obsidian-json-render` via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The default triage labels are used: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
