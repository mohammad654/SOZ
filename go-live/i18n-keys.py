"""Phase angular: which English keys are used, which are missing and which nobody asks for.

Reads every key of frontend/public/i18n/en.json, then every translate call in the frontend
sources. A key that is built from a variable is written here as a prefix, so a group that is
reached that way counts as used when the prefix matches.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
EN = ROOT / "frontend" / "public" / "i18n" / "en.json"
SRC = ROOT / "frontend" / "src"


def flatten(tree, prefix=""):
    for name, value in tree.items():
        key = f"{prefix}.{name}" if prefix else name
        if isinstance(value, dict):
            yield from flatten(value, key)
        else:
            yield key


def main():
    keys = set(flatten(json.loads(EN.read_text(encoding="utf-8"))))
    used = set()
    prefixes = set()
    quoted = re.compile(r"""['"`]([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9_]+)+)['"`]""")
    built = re.compile(r"""['"`]([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9_]+)*\.)['"`]\s*\+|['"`]([a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9_]+)*\.)\$\{""")
    for path in list(SRC.rglob("*.ts")) + list(SRC.rglob("*.html")):
        text = path.read_text(encoding="utf-8")
        used.update(match.group(1) for match in quoted.finditer(text))
        for match in built.finditer(text):
            prefixes.add(match.group(1) or match.group(2))
        # `error.${code}` and friends are built from a value the server sends.
        for match in re.finditer(r"""\$\{[^}]*\}""", text):
            pass
    missing = sorted(key for key in used if key not in keys and key.count(".") >= 1)
    unused = sorted(key for key in keys
                    if key not in used and not any(key.startswith(p) for p in prefixes))
    print(f"keys: {len(keys)}  used literally: {len(used & keys)}  prefixes: {len(prefixes)}")
    print(f"-- asked for but not in en.json: {len(missing)}")
    for key in missing:
        print(f"   {key}")
    print(f"-- in en.json but nobody asks for it: {len(unused)}")
    for key in unused:
        print(f"   {key}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
