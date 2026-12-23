#!/usr/bin/env bash
# Haalt precies één commit van een publieke repository op, zonder credentials.
#
# Gebruik: fetch-at-sha.sh <url> <40-teken-sha> <doelmap>
#
# Gebruikt voor de Semgrep-regels en voor de scripts van cardan-a11y/ci zelf.
# Faalt dicht: een sha die geen 40 hexadecimale tekens is, of een fetch die
# mislukt, stopt de job.
set -euo pipefail

url="${1:?url ontbreekt}"
sha="${2:?sha ontbreekt}"
dir="${3:?doelmap ontbreekt}"

if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error::'$sha' is geen volledige commit-sha (40 tekens)."
  exit 1
fi

rm -rf "$dir"
git -c init.defaultBranch=fetched init -q "$dir"
git -C "$dir" fetch -q --depth 1 "$url" "$sha"
git -C "$dir" -c advice.detachedHead=false checkout -q FETCH_HEAD

actual="$(git -C "$dir" rev-parse HEAD)"
if [ "$actual" != "$sha" ]; then
  echo "::error::Opgehaald $actual, verwacht $sha."
  exit 1
fi
echo "Opgehaald: $url@$sha -> $dir"
