# Global agent instructions

## Machine profile

- Apple Silicon macOS; Homebrew is at `/opt/homebrew` (Intel paths unsupported).
- Prefer OS-shipped tools over brew duplicates (macOS ships `jq`).

## Per-machine files vs public repos

- Machine-specific tweaks go in untracked local files (`~/.personal.zsh`,
  `~/.config/git/config.local`), never in public repos.
- This dotfiles repo is public: never commit secrets (GPG key material,
  exported keys, tokens).

## GitHub: connector vs `gh` CLI

- Connector = full-payload reads (`connector_github_app` for issue threads,
  PR diffs/reviews, semantic search); schemas load lazily via
  `search_tool_functions`. `gh` + `jq` = selective reads (`gh api -q '<jq>'`,
  `gh ... --json FIELDS --jq ...`) and all writes. Connector results land in
  the conversation verbatim (~20k chars for a full object) and persist;
  `gh -q` returns only the fields you ask for. Check `/context` if the share
  grows. The App token is read-only for ALL mutations (403 on any write);
  `gh` authenticates with your own keychain token.
- When running inside the nono sandbox, both `gh` (`~/.config/gh` unreadable)
  and `git` (`~/.config/git/config.local` unreadable) are blocked. Rule:
  connector for reads only; hand mutations and pushes to the user as
  ready-to-run commands. Git workaround for reads/commits: prefix with
  `GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null XDG_CONFIG_HOME=/tmp/nono-xdg`.
  SSH is blocked too, so `git push` always fails in-session.
  Sub-agents may lack shell access as well: when delegating a review or
  diff, paste the diff (or a temp-file path) into the sub-agent's prompt
  instead of asking it to run git. When handing the user PR-creation
  commands, write the PR body to a temp file and hand over
  `gh pr create --body-file <path>` — never nest markdown fences inside
  `$(cat <<'EOF')` substitutions.

## Formatters: allow reformatting only, never content changes

- `shfmt` may run freely (with or without `-w`): it is a pure formatter and
  cannot change semantics.
- `yq -i` may run only with the identity expression: `yq -i '.' FILE`.
  That is the format-only case. Any other expression (`yq -i '.x = 1'`,
  del, sort, etc.) changes real content and must ask for approval, even
  when a technicality could let it through an allowlist prefix.
- `jq` is read-only (no write-back equivalent of -i in normal use); fine
  as-is.

## Session isolation (worktrees)

- Repo has a GitHub remote (PR workflow): start every session in its own
  git worktree via the `vibe:worktree` skill (`~/.vibe/worktrees/<repo>/<name>/`),
  never in the shared main checkout. Branch named after the ticket it serves
  (e.g. `issue-67-job-cancel`), created from the remote default branch.
  One session = one worktree = one branch; one PR per branch.
- Sandbox override: this machine's nono sandbox only permits writes inside the
  repo, and agent file tools are blocked under `~/.vibe/worktrees/`, so create
  worktrees under `<repo>/.worktrees/<name>/` instead and add `.worktrees/` to
  `.git/info/exclude`.
- Local-only repo (no remote): work on `main` directly, no worktree needed.
- In a worktree session, never commit onto a branch your session did not
  create; if `git branch --show-current` is not yours, stop.

## Skills location

- The single global skills directory is `~/.agents/skills/`, which Vibe scans
  natively. Project skills live in `<project>/.agents/skills/`.
- Create skills directly in those locations. If a skill-writing flow puts a
  new global skill in `~/.vibe/skills/` (its coded default), move the folder
  to `~/.agents/skills/` and delete the emptied `~/.vibe/skills/` directory.
  Done when `~/.agents/skills/<name>/SKILL.md` exists and `~/.vibe/skills/`
  is absent.

## Matt Pocock engineering skills

- Installed globally (`~/.agents/skills/`): `triage`,
  `to-tickets`, `to-spec`, `wayfinder`, `domain-modeling`, etc. Repos set up
  with this scaffold keep conventions in `docs/agents/` (`issue-tracker.md`,
  `triage-labels.md`, `domain.md`) and an `## Agent skills` block in AGENTS.md.
  When present, read those docs before filing/triaging tickets or using domain
  vocabulary.
