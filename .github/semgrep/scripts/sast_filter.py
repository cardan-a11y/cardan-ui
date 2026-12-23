#!/usr/bin/env python3
"""Beoordeelt een Semgrep-rapport volgens het CI-beleid van Cardan.

PR-modus (--mode pr)
    Semgrep draaide met --baseline-commit, dus het rapport bevat alleen
    bevindingen die de pull request toevoegt. Elke bevinding blokkeert
    (beleidskader 7.1).

Releasemodus (--mode release)
    Volledige scan van de commit die live gaat. Alleen ernst ERROR (= hoog)
    blokkeert; WARNING en INFO worden gemeld (beleidskader 14.3 en 14.4).

Vals positieven (beleidskader 11)
    Een bevinding waarvan de fingerprint in .semgrep-exceptions.toml staat,
    blokkeert niet. Inline markers (nosemgrep) tellen niet: Semgrep draait met
    --disable-nosem. Semgrep CE levert zelf geen fingerprint ("requires
    login"), daarom berekenen we er een:

        sha256( regel-id + NUL + pad + NUL + gematchte code zonder witruimte )

    Die verandert niet als de code verschuift of opnieuw wordt opgemaakt
    (Pint, Prettier), wel als de code zelf of het bestandspad verandert. Dan moet de uitzondering opnieuw worden beoordeeld.

Centrale uitzonderingen (--central-exceptions)
    semgrep-central-exceptions.toml in cardan-a11y/ci geldt voor elke
    aangesloten repository. Een fingerprint kan daar niet: pad en code
    verschillen per repository. Een centrale uitzondering past daarom op een
    regel-id, optioneel beperkt tot padpatronen. Ze staat apart in de
    samenvatting en in het bewijs, met haar reden.

Centraal uitgesloten paden (--central-excludes)
    semgrep-central-excludes.txt in cardan-a11y/ci: gebouwde en meegeleverde
    bestanden (public/build/, public/js/filament/, dist/, *.min.js ...).
    run-semgrep.sh geeft ze als --exclude aan Semgrep; dit script laat een
    bevinding die er toch op valt ook weg, zodat het oordeel niet afhangt van
    hoe Semgrep --exclude uitlegt. Dat komt bovenop de .semgrepignore van de
    repository. De lijst staat in de samenvatting en in het bewijs: zo is te
    zien wat niet is bekeken (beleidskader 14.5).

Testcode, niet blokkerend
    Een bevinding in testcode blokkeert in geen van beide modi: testcode wordt
    niet uitgerold, dus ook een ERROR daarin bedreigt de release niet. Ze wordt
    wel gemeld (warning-annotatie, eigen groep in de samenvatting,
    test_code: true in result.json). Testcode is een pad met een mapsegment
    test/, tests/ of __tests__/ (op elke diepte), of een bestandsnaam
    *.spec.<ext> of *.test.<ext>. Nooit een losse substring "test":
    TestController.php en latest.js zijn productiecode. Dit is een aanvulling
    op beleidskader 7.1 en 14.3; uitzonderingen werken hier net zo.

Faalt dicht: een ontbrekend of onleesbaar rapport, een fout van Semgrep, of
een ongeldig uitzonderingenbestand maakt de check rood.

Alleen de standaardbibliotheek (Python 3.11+, voor tomllib).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import tomllib
from dataclasses import dataclass, field

BLOCKING_IN_RELEASE = {"ERROR", "CRITICAL", "HIGH"}
REQUIRED_KEYS = ("fingerprint", "rule", "path", "reason")
FINGERPRINT_RE = re.compile(r"^sha256:[0-9a-f]{64}$")
RULE_RE = re.compile(r"^[A-Za-z0-9_.-]+$")
CENTRAL_KEYS = ("rule", "paths", "reason", "pr")
CENTRAL_NAME = "semgrep-central-exceptions.toml (cardan-a11y/ci)"
EXCLUDES_NAME = "semgrep-central-excludes.txt (cardan-a11y/ci)"
TEST_DIRS = {"test", "tests", "__tests__"}
TEST_FILE_RE = re.compile(r"^.+\.(?:spec|test)\.[A-Za-z0-9]+$")


@dataclass
class Finding:
    rule: str
    path: str
    line: int
    end_line: int
    severity: str
    message: str
    fingerprint: str
    excepted: bool = False
    excepted_by: str = ""        # "repository" of "central"
    exception_reason: str = ""
    blocking: bool = False
    test_code: bool = False


@dataclass
class Outcome:
    findings: list[Finding] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    scanned: int = 0
    semgrep_version: str = "onbekend"
    excludes: list[str] = field(default_factory=list)   # centraal uitgesloten patronen
    excluded: int = 0                                   # bevindingen daarom weggelaten

    @property
    def test_findings(self) -> list[Finding]:
        """Testcode zonder uitzondering: gemeld, niet blokkerend."""
        return [f for f in self.findings if f.test_code and not f.excepted]

    @property
    def blocking(self) -> list[Finding]:
        return [f for f in self.findings if f.blocking]

    @property
    def failed(self) -> bool:
        return bool(self.problems or self.blocking)


def normalize_rule(check_id: str, prefix: str) -> str:
    if prefix and check_id.startswith(prefix):
        return check_id[len(prefix):]
    return check_id


def matched_code(root: str, path: str, start: int, end: int) -> str | None:
    root_real = os.path.realpath(root)
    full = os.path.realpath(os.path.join(root_real, path))
    if not full.startswith(root_real + os.sep):
        return None
    try:
        with open(full, encoding="utf-8", errors="replace") as fh:
            lines = fh.read().splitlines()
    except OSError:
        return None
    return "".join("".join(lines[start - 1:end]).split())


def fingerprint(rule: str, path: str, code: str) -> str:
    digest = hashlib.sha256("\0".join((rule, path, code)).encode("utf-8")).hexdigest()
    return f"sha256:{digest}"


def load_exceptions(path: str | None) -> tuple[list[dict], list[str]]:
    if not path or not os.path.exists(path):
        return [], []
    try:
        with open(path, "rb") as fh:
            data = tomllib.load(fh)
    except tomllib.TOMLDecodeError as exc:
        return [], [f"{os.path.basename(path)} is geen geldige TOML: {exc}"]

    unknown = set(data) - {"exception"}
    problems = [f"{os.path.basename(path)}: onbekende sleutel '{k}' (alleen [[exception]] is toegestaan)" for k in sorted(unknown)]
    items = data.get("exception", [])
    if not isinstance(items, list):
        return [], problems + ["'exception' moet een lijst van [[exception]]-blokken zijn"]

    seen: set[str] = set()
    for number, item in enumerate(items, 1):
        missing = [k for k in REQUIRED_KEYS if not str(item.get(k, "")).strip()]
        if missing:
            problems.append(f"uitzondering {number}: ontbreekt {', '.join(missing)}")
            continue
        if not FINGERPRINT_RE.match(item["fingerprint"]):
            problems.append(f"uitzondering {number}: fingerprint heeft niet de vorm sha256:<64 hex>")
        if item["fingerprint"] in seen:
            problems.append(f"uitzondering {number}: fingerprint staat er dubbel in")
        seen.add(item["fingerprint"])
    return items, problems


def glob_regex(pattern: str) -> re.Pattern[str]:
    """Padpatroon naar regex. `*` en `?` blijven binnen één map, `**` gaat over
    mappen heen, `**/` mag ook nul mappen zijn. Eindigt het patroon op `/`,
    dan telt alles in die map. Het patroon moet het hele pad dekken."""
    if pattern.endswith("/"):
        pattern += "**"
    out, i = [], 0
    while i < len(pattern):
        if pattern.startswith("**/", i):
            out.append("(?:.*/)?")
            i += 3
        elif pattern.startswith("**", i):
            out.append(".*")
            i += 2
        elif pattern[i] == "*":
            out.append("[^/]*")
            i += 1
        elif pattern[i] == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(pattern[i]))
            i += 1
    return re.compile("".join(out))


def load_central(path: str | None) -> tuple[list[dict], list[str]]:
    """Leest de centrale uitzonderingen. Strenger dan het bestand van een
    repository: het geldt overal, dus een fout mag niet stilletjes verbreden."""
    if path is None:
        return [], []
    if not os.path.exists(path):
        return [], [f"{CENTRAL_NAME} ontbreekt: de tooling is niet volledig uitgepakt."]
    try:
        with open(path, "rb") as fh:
            data = tomllib.load(fh)
    except tomllib.TOMLDecodeError as exc:
        return [], [f"{CENTRAL_NAME} is geen geldige TOML: {exc}"]

    problems = [f"{CENTRAL_NAME}: onbekende sleutel '{k}' (alleen [[exception]] is toegestaan)"
                for k in sorted(set(data) - {"exception"})]
    items = data.get("exception", [])
    if not isinstance(items, list):
        return [], problems + [f"{CENTRAL_NAME}: 'exception' moet een lijst van [[exception]]-blokken zijn"]

    valid: list[dict] = []
    seen: set[tuple] = set()
    for number, item in enumerate(items, 1):
        where = f"{CENTRAL_NAME}, uitzondering {number}"
        if not isinstance(item, dict):
            problems.append(f"{where}: geen [[exception]]-blok")
            continue
        errors = [f"onbekende sleutel '{k}' (toegestaan: {', '.join(CENTRAL_KEYS)})"
                  for k in sorted(set(item) - set(CENTRAL_KEYS))]
        rule = item.get("rule")
        if not isinstance(rule, str) or not RULE_RE.match(rule):
            errors.append("`rule` moet één volledige regel-id zijn (letters, cijfers, . _ -), zonder jokertekens")
        if not isinstance(item.get("reason"), str) or not item["reason"].strip():
            errors.append("ontbreekt reason")
        if "pr" in item and (not isinstance(item["pr"], int) or isinstance(item["pr"], bool) or item["pr"] < 1):
            errors.append("`pr` moet het nummer van een pull request zijn")
        paths = item.get("paths")
        if "paths" in item:
            if not isinstance(paths, list) or not paths:
                errors.append("`paths` moet een niet-lege lijst zijn; laat de sleutel weg voor alle bestanden")
                paths = []
            for pattern in paths:
                if not isinstance(pattern, str) or not pattern.strip():
                    errors.append("`paths` bevat een leeg patroon")
                elif pattern.startswith("/") or ".." in pattern.split("/") or pattern.startswith("./"):
                    errors.append(f"patroon '{pattern}' moet relatief zijn vanaf de root, zonder ./ of ..")
        if errors:
            problems.extend(f"{where}: {e}" for e in errors)
            continue
        key = (rule, tuple(sorted(paths or ())))
        if key in seen:
            problems.append(f"{where}: staat er dubbel in")
            continue
        seen.add(key)
        valid.append({**item, "_patterns": [glob_regex(p) for p in paths or ()]})
    return valid, problems


def _relative(path: str) -> str:
    return path[2:] if path.startswith("./") else path


def central_match(rule: str, path: str, central: list[dict]) -> dict | None:
    path = _relative(path)
    for e in central:
        if e["rule"] != rule:
            continue
        if not e["_patterns"] or any(p.fullmatch(path) for p in e["_patterns"]):
            return e
    return None


def load_excludes(path: str | None) -> tuple[list[str], list[re.Pattern[str]], list[str]]:
    """Leest de centraal uitgesloten paden: één patroon per regel, # is
    commentaar. Dezelfde schrijfwijze als bij de padpatronen van de centrale
    uitzonderingen (glob_regex). Faalt dicht: het bestand geldt overal."""
    if path is None:
        return [], [], []
    if not os.path.exists(path):
        return [], [], [f"{EXCLUDES_NAME} ontbreekt: de tooling is niet volledig uitgepakt."]
    patterns, problems = [], []
    with open(path, encoding="utf-8") as fh:
        for number, line in enumerate(fh, 1):
            pattern = line.split("#", 1)[0].strip()
            if not pattern:
                continue
            if (pattern.startswith(("/", "./", "!")) or ".." in pattern.split("/")
                    or any(c.isspace() for c in pattern)):
                problems.append(f"{EXCLUDES_NAME}, regel {number}: patroon '{pattern}' moet relatief zijn "
                                "vanaf de root, zonder ./, .., ! of spaties")
                continue
            patterns.append(pattern)
    if not patterns and not problems:
        problems.append(f"{EXCLUDES_NAME} bevat geen patronen.")
    return patterns, [glob_regex(p) for p in patterns], problems


def is_test_code(path: str) -> bool:
    """Testcode: een mapsegment test/, tests/ of __tests__/ op elke diepte, of
    een bestandsnaam *.spec.<ext> of *.test.<ext>. Alleen hele segmenten en
    hoofdlettergevoelig, nooit een substring: TestController.php,
    TestimonialService.php, latest.js en app/contest/ zijn productiecode."""
    *dirs, name = _relative(path).split("/")
    return bool(TEST_DIRS.intersection(dirs) or TEST_FILE_RE.match(name))


def evaluate(report_path: str, root: str, mode: str, exceptions_path: str | None,
             rule_prefix: str, semgrep_exit: int, central_path: str | None = None,
             excludes_path: str | None = None) -> Outcome:
    out = Outcome()
    out.excludes, exclude_res, problems = load_excludes(excludes_path)
    out.problems.extend(problems)

    if semgrep_exit != 0:
        out.problems.append(f"Semgrep eindigde met exitcode {semgrep_exit}: de scan is niet betrouwbaar afgerond.")

    try:
        with open(report_path, encoding="utf-8") as fh:
            report = json.load(fh)
    except (OSError, json.JSONDecodeError) as exc:
        out.problems.append(f"Het Semgrep-rapport is niet te lezen: {exc}")
        return out

    out.semgrep_version = str(report.get("version", "onbekend"))
    out.scanned = len(report.get("paths", {}).get("scanned", []) or [])

    for err in report.get("errors", []) or []:
        text = f"{err.get('type', 'fout')}: {str(err.get('message', '')).strip()[:300]}"
        if err.get("level") == "error":
            out.problems.append(f"Semgrep meldt een fout: {text}")
        else:
            out.warnings.append(f"Semgrep meldt: {text}")

    exceptions, problems = load_exceptions(exceptions_path)
    out.problems.extend(problems)
    known = {e["fingerprint"]: e for e in exceptions if "fingerprint" in e}
    used: set[str] = set()
    central, problems = load_central(central_path)
    out.problems.extend(problems)

    for result in report.get("results", []) or []:
        rule = normalize_rule(str(result.get("check_id", "")), rule_prefix)
        path = str(result.get("path", ""))
        if any(p.fullmatch(_relative(path)) for p in exclude_res):
            out.excluded += 1
            continue
        start = int(result.get("start", {}).get("line", 0))
        end = int(result.get("end", {}).get("line", start))
        extra = result.get("extra", {}) or {}
        severity = str(extra.get("severity", "")).upper()
        code = matched_code(root, path, start, end)
        if code is None:
            out.problems.append(f"{path}:{start}: de gematchte code is niet te lezen, dus geen fingerprint.")
            code = ""
        f = Finding(rule=rule, path=path, line=start, end_line=end, severity=severity,
                    message=" ".join(str(extra.get("message", "")).split()),
                    fingerprint=fingerprint(rule, path, code), test_code=is_test_code(path))
        central_hit = central_match(rule, path, central)
        if f.fingerprint in known:
            f.excepted, f.excepted_by = True, "repository"
            f.exception_reason = str(known[f.fingerprint].get("reason", ""))
            used.add(f.fingerprint)
        elif central_hit:
            f.excepted, f.excepted_by = True, "central"
            f.exception_reason = str(central_hit["reason"])
        elif f.test_code:
            pass  # testcode: gemeld, niet blokkerend, in beide modi
        elif mode == "pr" or severity in BLOCKING_IN_RELEASE:
            f.blocking = True
        out.findings.append(f)

    if out.excluded:
        out.warnings.append(
            f"{out.excluded} bevinding(en) op een centraal uitgesloten pad weggelaten. Semgrep had die paden "
            "niet moeten scannen (--exclude); meld dit aan de beheerder van cardan-a11y/ci.")

    if mode == "release":
        for e in exceptions:
            if e.get("fingerprint") and e["fingerprint"] not in used:
                out.warnings.append(
                    f"Uitzondering voor {e.get('rule')} in {e.get('path')} past op geen bevinding meer. "
                    "Haal haar weg uit .semgrep-exceptions.toml.")
    return out


def _escape_data(text: str) -> str:
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def _escape_property(text: str) -> str:
    return _escape_data(text).replace(":", "%3A").replace(",", "%2C")


def annotations(out: Outcome) -> list[str]:
    lines = []
    for f in out.findings:
        if f.excepted:
            continue
        level = "error" if f.blocking else "warning"
        title = f"Semgrep {f.severity}{' (testcode, niet blokkerend)' if f.test_code else ''}: {f.rule}"
        props = f"file={_escape_property(f.path)},line={f.line},endLine={f.end_line},title={_escape_property(title)}"
        lines.append(f"::{level} {props}::{_escape_data(f.message)}")
    for p in out.problems:
        lines.append(f"::error::{_escape_data(p)}")
    for w in out.warnings:
        lines.append(f"::warning::{_escape_data(w)}")
    return lines


def plain(out: Outcome, mode: str) -> list[str]:
    """Uitvoer voor de terminal (--format plain): geen GitHub-annotaties.

    Eén regel per bevinding, `pad:regel regel-id melding`, gegroepeerd zoals
    de samenvatting. Gebruikt door scripts/local-scan.sh.
    """
    def one_line(text: str) -> str:
        text = " ".join(text.split())
        return text if len(text) <= 300 else text[:297] + "..."

    def rows(title: str, items: list[Finding], reason: bool = False) -> list[str]:
        if not items:
            return []
        lines = [f"{title} ({len(items)}):"]
        for f in items:
            extra = f"  (reden: {one_line(f.exception_reason)})" if reason and f.exception_reason else ""
            lines.append(f"  {f.path}:{f.line} {f.rule} [{f.severity}] {one_line(f.message)}{extra}")
        return lines

    title = "PR-modus: alleen nieuwe bevindingen, elke bevinding blokkeert" if mode == "pr" \
        else "Releasemodus: volledige scan, ernst ERROR (hoog) blokkeert"
    verdict = "ROOD" if out.failed else "GROEN"
    reported = [f for f in out.findings if not f.excepted and not f.blocking and not f.test_code]
    lines = [f"SAST (Semgrep {out.semgrep_version}): {verdict}. {title}. Gescande bestanden: {out.scanned}."]
    if out.problems:
        lines.append(f"Fouten ({len(out.problems)}):")
        lines += [f"  - {one_line(p)}" for p in out.problems]
    lines += rows("Blokkerend", out.blocking)
    lines += rows("Gemeld, niet blokkerend", reported)
    lines += rows("Testcode, niet blokkerend", out.test_findings)
    lines += rows("Uitgezonderd (.semgrep-exceptions.toml)",
                  [f for f in out.findings if f.excepted_by == "repository"], reason=True)
    lines += rows("Uitgezonderd centraal (cardan-a11y/ci)",
                  [f for f in out.findings if f.excepted_by == "central"], reason=True)
    if out.warnings:
        lines.append(f"Waarschuwingen ({len(out.warnings)}):")
        lines += [f"  - {one_line(w)}" for w in out.warnings]
    return lines


def toml_block(f: Finding) -> str:
    return (
        "[[exception]]\n"
        f'fingerprint = "{f.fingerprint}"\n'
        f'rule = "{f.rule}"\n'
        f'path = "{f.path}"\n'
        'reason = "VUL IN: waarom dit geen kwetsbaarheid is"\n'
        'pr = 0  # VUL IN: nummer van de pull request met de motivering\n'
    )


def summary(out: Outcome, mode: str) -> str:
    title = "PR-modus: alleen nieuwe bevindingen, elke bevinding blokkeert" if mode == "pr" \
        else "Releasemodus: volledige scan, ernst ERROR (hoog) blokkeert"
    excepted = [f for f in out.findings if f.excepted_by == "repository"]
    central = [f for f in out.findings if f.excepted_by == "central"]
    tests = out.test_findings
    reported = [f for f in out.findings if not f.excepted and not f.blocking and not f.test_code]
    verdict = "❌ Rood" if out.failed else "✅ Groen"
    md = [f"## SAST (Semgrep {out.semgrep_version}): {verdict}", "", f"_{title}._", ""]
    if out.excludes:
        md += ["Centraal uitgesloten (niet bekeken): "
               + ", ".join(f"`{p}`" for p in out.excludes) + ".", ""]
    md += ["| | Aantal |", "|---|---|",
           f"| Gescande bestanden | {out.scanned} |",
           f"| Blokkerend | {len(out.blocking)} |",
           f"| Gemeld, niet blokkerend | {len(reported)} |"]
    if tests:
        md.append(f"| Testcode, niet blokkerend | {len(tests)} |")
    md += [f"| Uitgezonderd (.semgrep-exceptions.toml) | {len(excepted)} |",
           f"| Uitgezonderd centraal (cardan-a11y/ci) | {len(central)} |", ""]

    def table(rows: list[Finding]) -> list[str]:
        t = ["| Ernst | Regel | Plaats | Melding |", "|---|---|---|---|"]
        for f in rows:
            msg = f.message.replace("|", "\\|")
            t.append(f"| {f.severity} | `{f.rule}` | `{f.path}:{f.line}` | {msg[:200]} |")
        return t + [""]

    if out.problems:
        md += ["### Fouten", ""] + [f"- {p}" for p in out.problems] + [""]
    if out.blocking:
        md += ["### Blokkerende bevindingen", ""] + table(out.blocking)
        md += ["### Wat nu", "",
               "1. **Los de bevinding op** in de code. Dat is altijd de eerste keus.",
               "2. Is het aantoonbaar **geen kwetsbaarheid**? Zet dan het blok hieronder in "
               "`.semgrep-exceptions.toml`, vul `reason` en `pr` in, en zet de motivering in de "
               "beschrijving van de pull request. De eigenaar van de repository keurt goed (CODEOWNERS).",
               "3. Is het een vals positief dat in **elke repository** onterecht is? Vraag de beheerder "
               "van `cardan-a11y/ci` om een centrale uitzondering (`semgrep-central-exceptions.toml`).",
               "4. Inline `nosemgrep` werkt niet: dat staat het beleid niet toe.", "",
               "```toml"] + [toml_block(f) for f in out.blocking] + ["```", ""]
    if reported:
        md += ["### Gemeld, niet blokkerend", ""] + table(reported)
    if tests:
        md += ["### Testcode, niet blokkerend", "",
               "_Testcode wordt niet uitgerold. Los een echte fout wel op; een uitzondering werkt hier net zo._", ""]
        md += table(tests)
    if central:
        md += ["### Centraal uitgezonderd (cardan-a11y/ci)", "",
               "| Ernst | Regel | Plaats | Reden |", "|---|---|---|---|"]
        for f in central:
            reason = " ".join(f.exception_reason.split()).replace("|", "\\|")
            md.append(f"| {f.severity} | `{f.rule}` | `{f.path}:{f.line}` | {reason[:200]} |")
        md.append("")
    if out.warnings:
        md += ["### Waarschuwingen", ""] + [f"- {w}" for w in out.warnings] + [""]
    return "\n".join(md) + "\n"


def result_json(out: Outcome, mode: str, args: argparse.Namespace) -> dict:
    return {
        "mode": mode,
        "verdict": "fail" if out.failed else "pass",
        "semgrep_version": out.semgrep_version,
        "semgrep_image": args.image,
        "rules_sha": args.rules_sha,
        "commit": args.commit,
        "scanned_files": out.scanned,
        "central_excludes": out.excludes,
        "counts": {
            "blocking": len(out.blocking),
            # reported: alles wat niet blokkeert en niet is uitgezonderd, ook testcode
            # (blocking + reported + excepted = aantal findings, net als vóór v1.0.2).
            "reported": len([f for f in out.findings if not f.excepted and not f.blocking]),
            "excepted": len([f for f in out.findings if f.excepted]),
            "excepted_central": len([f for f in out.findings if f.excepted_by == "central"]),
            "test_code": len(out.test_findings),          # deel van reported
            "excluded_central": out.excluded,             # weggelaten, staan niet in findings
        },
        "problems": out.problems,
        "findings": [f.__dict__ for f in out.findings],
    }


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--mode", choices=("pr", "release"), required=True)
    p.add_argument("--report", required=True, help="semgrep.json")
    p.add_argument("--root", required=True, help="map van de gescande repository")
    p.add_argument("--exceptions", help=".semgrep-exceptions.toml (mag ontbreken)")
    p.add_argument("--central-exceptions",
                   help="semgrep-central-exceptions.toml uit cardan-a11y/ci (moet bestaan als deze optie is gegeven)")
    p.add_argument("--central-excludes",
                   help="semgrep-central-excludes.txt uit cardan-a11y/ci (moet bestaan als deze optie is gegeven)")
    p.add_argument("--rule-prefix-file", help="bestand met het voorvoegsel van de regel-id's")
    p.add_argument("--semgrep-exit", type=int, default=0)
    p.add_argument("--summary", help="bestand waar de Markdown-samenvatting aan wordt toegevoegd")
    p.add_argument("--result", help="bestand voor het JSON-resultaat (bewijs)")
    p.add_argument("--image", default="")
    p.add_argument("--rules-sha", default="")
    p.add_argument("--commit", default="")
    p.add_argument("--format", choices=("github", "plain"), default="github",
                   help="github: annotaties (::error/::warning) voor de CI; "
                        "plain: leesbare regels voor de terminal (lokale scan)")
    args = p.parse_args(argv)

    prefix = ""
    if args.rule_prefix_file and os.path.exists(args.rule_prefix_file):
        with open(args.rule_prefix_file, encoding="utf-8") as fh:
            prefix = fh.read().strip()

    out = evaluate(args.report, args.root, args.mode, args.exceptions, prefix, args.semgrep_exit,
                   args.central_exceptions, args.central_excludes)

    for line in (plain(out, args.mode) if args.format == "plain" else annotations(out)):
        print(line)
    text = summary(out, args.mode)
    if args.summary:
        with open(args.summary, "a", encoding="utf-8") as fh:
            fh.write(text)
    else:
        print(text)
    if args.result:
        with open(args.result, "w", encoding="utf-8") as fh:
            json.dump(result_json(out, args.mode, args), fh, indent=2, ensure_ascii=False)

    return 1 if out.failed else 0


if __name__ == "__main__":
    sys.exit(main())
