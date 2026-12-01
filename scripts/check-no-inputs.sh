#!/usr/bin/env bash
# Fails if anything that looks like puzzle input, puzzle text or a session cookie is tracked by git.
# Advent of Code asks that inputs and puzzle texts are not published, and this repository is public.
# Runs in CI; run it locally before pushing if in doubt.
set -euo pipefail

root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"

suspicious="$(git -C "$root" ls-files | grep -E -i '(^|/)inputs?(_[0-9]{4})?/|(^|/)input[^/]*\.txt$|(^|/)\.session$|(^|/)\.aoc-session$|\.answers\.json$|\.example\.txt$|\.puzzle\.md(\.partial)?$' || true)"

if [[ -n "$suspicious" ]]; then
  echo "Dessa spårade filer ser ut som pusselindata, pusseltext, sessionskaka eller svarslogg och får inte finnas i repot:" >&2
  echo "$suspicious" >&2
  echo "Ta bort dem ur git (git rm --cached <fil>) och håll dem i den git-ignorerade mappen inputs/." >&2
  exit 1
fi

echo "Ingen indata eller pusseltext spårad i git."
