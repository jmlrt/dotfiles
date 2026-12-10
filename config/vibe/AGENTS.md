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

- Use the `connector_github_app` tools for reads where the full structured
  object is useful: issue threads with comments, PR details/diff/reviews,
  semantic issue search. Connector schemas load lazily via
  `search_tool_functions`, so a connector you never call costs no context.
- Use `gh` for anything that mutates (create/update PRs, issues, comments):
  the GitHub App token is read-only for ALL mutations (403 on any write,
  issues included); `gh` authenticates with your own keychain token.
  `gh auth status`, `gh pr create`, `gh pr view` are allowlisted in Vibe's
  bash allowlist, but in-session the nono sandbox blocks `gh` outright
  (`~/.config/gh` unreadable). In-session rule: `connector_github_app` for
  reads only; hand mutations to the user as ready-to-run `gh` commands
  (e.g. an idempotent script in the scratchpad). On any
  `NONO SANDBOX - PERMISSION DENIED`, load the `nono-sandbox` skill.
- In-session, `git` also hits the nono sandbox (`~/.config/git/config.local`
  unreadable). Workaround for reads/commits: prefix with
  `GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null XDG_CONFIG_HOME=/tmp/nono-xdg`.
  SSH is blocked too, so `git push` always fails in-session — hand push/PR
  commands to the user, as a single script that `cd`s into the exact worktree
  and names refs explicitly (`branch:branch`, never bare `HEAD:`).
- When only a few fields of a large object are needed (release notes, issue
  state, PR status), prefer `gh api ... -q '<jq>'` or `gh ... --json FIELDS
  --jq ...` over the connector: connector results land in the conversation
  verbatim (a full release object is ~20k chars) and persist for the rest
  of the session, while `gh -q` returns only the selected fields.
- Rule of thumb: connector = full-payload reads; `gh` + `jq` = selective
  reads and all writes. Check `/context` if the tools/conversation share
  grows.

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
