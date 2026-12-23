#!/usr/bin/env bash
# Draait Semgrep op een repository, met de vastgepinde image en regels.
#
# Alles via omgevingsvariabelen:
#   SRC       map met de te scannen repository (een git-checkout)
#   RULES     map met semgrep-rules op SEMGREP_RULES_SHA (zie fetch-at-sha.sh)
#   OUT       map voor semgrep.json, semgrep.sarif en rule-prefix
#   LANGS     uitvoer van detect-languages.sh, bijvoorbeeld "php js"
#   BASELINE  optioneel: een commit. Dan meldt Semgrep alleen wat daarna nieuw is.
#   SEMGREP_IMAGE   uit versions.env (wordt hier ingelezen)
#   SEMGREP_LOCAL=1 alleen voor lokaal testen: gebruik `semgrep` uit het PATH
#
# Centraal uitgesloten paden komen uit semgrep-central-excludes.txt naast
# versions.env. Vast pad, geen variabele: een repository kan ze niet uitzetten.
#
# Exitcode: die van Semgrep. Zonder --error is dat 0 bij bevindingen en
# niet-0 bij een fout. Het oordeel over bevindingen geeft sast_filter.py.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=/dev/null
source "$here/../versions.env"

: "${SRC:?}" "${RULES:?}" "${OUT:?}"
LANGS="${LANGS:-}"
BASELINE="${BASELINE:-}"
EXCLUDES="$here/../semgrep-central-excludes.txt"
mkdir -p "$OUT"

# Centraal uitgesloten paden. Ontbreekt de lijst, dan is de tooling niet
# volledig uitgepakt: faal dicht in plaats van alles te scannen of niets.
if [ ! -f "$EXCLUDES" ]; then
  echo "::error::$EXCLUDES ontbreekt: de tooling is niet volledig uitgepakt."
  exit 2
fi
excludes=()
while IFS= read -r pattern || [ -n "$pattern" ]; do
  pattern="${pattern%%#*}"
  pattern="${pattern//[[:space:]]/}"
  if [ -n "$pattern" ]; then excludes+=("--exclude=$pattern"); fi
done < "$EXCLUDES"
if [ "${#excludes[@]}" -eq 0 ]; then
  echo "::error::$EXCLUDES bevat geen patronen."
  exit 2
fi

if [ -z "${LANGS// /}" ]; then
  echo "::notice::Geen PHP of JavaScript/TypeScript gevonden; niets te scannen."
  printf '{"version":"n/a","results":[],"errors":[],"paths":{"scanned":[]}}\n' > "$OUT/semgrep.json"
  : > "$OUT/rule-prefix"
  exit 0
fi

if [ "${SEMGREP_LOCAL:-0}" = 1 ]; then
  rules_in_scan="$(cd "$RULES" && pwd)"
  out_in_scan="$(cd "$OUT" && pwd)"
  cd "$SRC"
  run=(semgrep)
else
  rules_in_scan=/rules
  out_in_scan=/out
  # --user: de container schrijft als de runner-gebruiker, zodat git (voor
  # --baseline-commit) de checkout als eigen map ziet. safe.directory is een
  # tweede vangnet voor hetzelfde.
  run=(docker run --rm
    --user "$(id -u):$(id -g)"
    -e HOME=/tmp
    -e SEMGREP_SEND_METRICS=off
    -e GIT_CONFIG_COUNT=1 -e GIT_CONFIG_KEY_0=safe.directory -e GIT_CONFIG_VALUE_0=/src
    --volume "$SRC:/src"
    --volume "$RULES:/rules:ro"
    --volume "$OUT:/out"
    --workdir /src
    "$SEMGREP_IMAGE" semgrep)
fi

configs=()
for lang in $LANGS; do
  case "$lang" in
    php) configs+=(--config "$rules_in_scan/php/lang/security" --config "$rules_in_scan/php/laravel") ;;
    # Net als bij PHP alleen beveiligingsregels: de mappen best-practice,
    # correctness en portability zijn stijlregels (bijv. React/i18next).
    js)
      while IFS= read -r dir; do configs+=(--config "$rules_in_scan/$dir"); done \
        < <(cd "$RULES" && find javascript typescript -type d -name security -prune | sort)
      configs+=(--config "$rules_in_scan/javascript/audit") ;;
    *)   echo "::error::Onbekende taal '$lang'."; exit 2 ;;
  esac
done

# Semgrep zet het pad van de regelmap voor elke regel-id
# (/rules/php/... wordt "rules.php..."). sast_filter.py haalt dit weg.
prefix="${rules_in_scan#/}"
printf '%s.\n' "${prefix//\//.}" > "$OUT/rule-prefix"

# --exclude volgt in Semgrep 1.177.0 de gitignore-regels, ook naast een eigen
# .semgrepignore: "public/build/" geldt alleen vanaf de root, "**/dist/" op
# elke diepte. tests/e2e.sh toetst dat met de vastgepinde versie.
args=(scan "${configs[@]}" "${excludes[@]}"
  --metrics off
  --disable-version-check
  --disable-nosem
  --json-output "$out_in_scan/semgrep.json"
  --sarif-output "$out_in_scan/semgrep.sarif")
if [ -n "$BASELINE" ]; then
  args+=(--baseline-commit "$BASELINE")
fi
args+=(.)

echo "Semgrep: talen '$LANGS', baseline '${BASELINE:-geen (volledige scan)}'"
set +e
"${run[@]}" "${args[@]}"
code=$?
set -e
echo "Semgrep eindigde met exitcode $code."
exit "$code"
