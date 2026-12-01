#!/usr/bin/env bash
# Records a day's terminal visualization for the Pages site:
#   docs/<year>/<dd>.cast  (asciinema, played on the day page)
#   docs/<year>/<dd>.gif   (the same recording as a GIF, made with agg)
#
# Usage: scripts/record.sh <year> <day> [--delay-ms N] [--input <file>]
# Use --input with the puzzle's example or made-up input (kept in the git-ignored inputs/), never the real input,
# unless the captain decided otherwise.
# RECORD_SIZE=COLSxROWS (e.g. 120x60) fixes the recorded terminal size; otherwise the current terminal's size is used.
# Needs: asciinema (https://docs.asciinema.org) and agg (https://github.com/asciinema/agg).
# The day must implement IVisualizedDay. Without --input, the real input is fetched first if it is missing.
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "Användning: scripts/record.sh <år> <dag> [--delay-ms N] [--input <fil>]" >&2
  exit 2
fi

year="$1"
day="$2"
shift 2
dd="$(printf '%02d' "$((10#$day))")"

for tool in asciinema agg dotnet; do
  if ! command -v "$tool" >/dev/null; then
    echo "$tool saknas. Installera det först (se README.md, avsnittet Visualiseringar)." >&2
    exit 1
  fi
done

root="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
mkdir -p "$root/docs/$year"

dotnet build "$root/src/Runner" -c Release --nologo -v quiet

# Run from the repository root with a relative path: the command is stored in the public recording,
# so it must not reveal local paths.
cd "$root"
runner=(dotnet artifacts/bin/Runner/release/Runner.dll)

# Without --input, fetch before recording so the recording only shows the animation.
if [[ " $* " != *" --input "* ]]; then
  "${runner[@]}" fetch "$year" "$day"
fi

command="$(printf '%q ' "${runner[@]}" visualize "$year" "$day" "$@")"
size=()
if [[ -n "${RECORD_SIZE:-}" ]]; then
  size=(--window-size "$RECORD_SIZE")
fi
asciinema rec --overwrite --quiet ${size[@]+"${size[@]}"} --command "$command" "docs/$year/$dd.cast"
agg "docs/$year/$dd.cast" "docs/$year/$dd.gif"

echo
echo "Klart: docs/$year/$dd.cast och docs/$year/$dd.gif"
echo "Front matter till docs/$year/$dd.md:"
echo "cast: /$year/$dd.cast"
echo "gif: /$year/$dd.gif"
