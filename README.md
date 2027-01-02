# Dotfiles

Personal dotfiles for macOS. Files are version-controlled here and symlinked into place by `install.sh`.

## Bootstrap a new machine

```bash
# 1. Install Homebrew, clone this repo, then install packages
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
mkdir ~/Code
git clone https://github.com/jmlrt/dotfiles.git ~/Code/dotfiles
brew bundle --file ~/Code/dotfiles/Brewfile

# 2. Symlink configs (force-replaces anything already at the destinations)
~/Code/dotfiles/install.sh

# 3. Personal symlink config (need Synoligy Drive sync configured)
~/SynologyDrive/Dotfiles/install.sh

# 4. Open Hammerspoon 2, then allow it in Privacy & Security > System & App Protection Override ("Override System Protections") and in Notifications
open -a "Hammerspoon 2"
# Shortcut reference: see SHORTCUTS.md

# 5. Setup my personal tools
gh auth login
gh repo clone jmlrt/clipmd ~/Code/clipmd
gh repo clone jmlrt/skills ~/Code/skills
gh repo clone jmlrt/spotfm ~/Code/spotfm
gh repo clone jmlrt/toolbox ~/Code/toolbox

for d in ~/Code/clipmd ~/Code/dotfiles ~/Code/skills ~/Code/spotfm ~/Code/toolbox; do
  (cd "$d" && pre-commit install)
done

uv tool install --editable ~/Code/clipmd
uv tool install --editable ~/Code/spotfm
uv tool install --editable ~/Code/toolbox/bw-backup

mkdir -p ~/.agents/skills
ln -ns ~/Code/skills/skills/<skill> ~/.agents/skills/<skill>
```

## Notes

- Brewfile notes that `brew bundle dump --force` strips on every run, so they live here instead:
  - `bw-backup`, `clipmd`, `spotfm` are personal tools installed editable from `~/Code/...` (see bootstrap above). They are listed as bare `uv` entries in the Brewfile on purpose: `brew bundle` rejects local-path `source:` stanzas and its `uv tool list` parser cannot read git sources back, so a sourced entry never matches the installed tool. Bare entries let `brew bundle check`/`cleanup` recognize the tools once installed.
  - `coreutils` is required for `shred`, used by `bw-backup`.
- To migrate the GPG signing key manually:

```bash
# old machine: export ASCII-armored (safe to move via any text channel, e.g. clipboard)
gpg --armor --export-secret-keys <KEYID> | pbcopy

# new machine: import, set ultimate trust, and point git at it
mkdir -p ~/.gnupg && chmod 700 ~/.gnupg   # 700, not 600: without the execute bit gpg cannot read the directory
pbpaste | gpg --import
echo <KEYID>:6 | gpg --import-ownertrust
git config --file ~/.config/git/config.local user.signingkey <KEYID>   # the primary [SC] key ID — the [E] encryption subkey cannot sign
gpgconf --kill gpg-agent   # pick up the new gpg-agent.conf / pinentry

# verify, then delete the key material from wherever you staged it
echo test | gpg --clearsign > /dev/null && echo "signing OK"
```
