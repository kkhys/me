#!/usr/bin/env bash
# Makes a fresh git worktree able to run the dev servers: fills the content
# submodule directories, then installs dependencies. Safe to run again.
set -euo pipefail

cd "$(dirname "$0")/.."
primary="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")"

# The content is copied from the primary checkout, not checked out as
# submodules: an APFS clone (`cp -c`) takes no disk for ~2.7 GB of images and
# needs no network, and git refuses to remove a worktree that holds submodules.
# Without its `.git` a copy is plain files under a gitlink, which git reports
# as an unpopulated submodule, so the worktree stays clean.
# `/bin/cp` by path: the Nix shell puts GNU cp first on PATH, which has no -c.
# shortcut: macOS only, switch to `cp --reflink=auto` when a Linux machine needs it
if [ "$(git rev-parse --show-toplevel)" != "$primary" ]; then
  git config --file .gitmodules --get-regexp '^submodule\..*\.path$' |
    while read -r _ path; do
      if [ -n "$(ls -A "$path" 2>/dev/null)" ]; then
        continue
      fi
      if [ -z "$(ls -A "$primary/$path" 2>/dev/null)" ]; then
        echo "skip $path: not initialised in $primary" >&2
        continue
      fi
      mkdir -p "$path"
      /bin/cp -cR "$primary/$path/." "$path"
      rm -rf "$path/.git" "$path/node_modules"
      echo "copied $path"
    done
fi

# Node.js and pnpm come from the Nix flake, which direnv loads per directory;
# a new worktree is a new directory, so it has to be allowed once.
if command -v direnv >/dev/null; then
  direnv allow .
  direnv exec . pnpm install
else
  pnpm install
fi
