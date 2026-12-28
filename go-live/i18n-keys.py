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
API = ROOT / "backend" / "src" / "main" / "java"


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
    seen = set()
    prefixes = set()
    # Only a real ask counts: a key before the transloco pipe, or one handed to translate().
    quoted = re.compile(
        r"""['"`]([a-zA-Z0-9_.]+)['"`]\s*\|\s*transloco"""
        r"""|(?:translate|selectTranslate|translateObject)\(\s*['"`]([a-zA-Z0-9_.]+)['"`]""")
    # A key built from a value, such as 'error.' + code or `status.${name}`: the group counts
    # as used, because which one of them is asked for is only known while the page runs.
    built = re.compile(
        r"""['"`]([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*\.)['"`]\s*\+"""
        r"""|['"`]([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*\.)\$\{"""
        r"""|['"`]([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)*\.)['"`]\s*\+\s*""")
    # Any text in quotes that reads like a key. A key inside a question, such as
    # (dark() ? 'admin.theme.light' : 'admin.theme.dark') | transloco, is found this way and not
    # by the stricter pattern above, so this is what says whether a key is asked for at all.
    looks_like = re.compile(r"""['"`]([a-zA-Z0-9_]+(?:\.[a-zA-Z0-9_]+)+)['"`]""")
    for path in list(SRC.rglob("*.ts")) + list(SRC.rglob("*.html")):
        text = path.read_text(encoding="utf-8")
        seen.update(match.group(1) for match in looks_like.finditer(text))
        for match in quoted.finditer(text):
            asked = match.group(1) or match.group(2)
            # 'orderStatus.' | transloco is the first half of a key built from a value.
            (prefixes if asked.endswith(".") else used).add(asked)
        for match in built.finditer(text):
            prefixes.add(match.group(1) or match.group(2) or match.group(3))
    # The writer's portal shows a notification by the key the server wrote with it, so what the
    # API names counts as asked for as well.
    for path in API.rglob("*.java"):
        for match in re.finditer(r'"(notification\.[a-zA-Z0-9_.]+)"', path.read_text(encoding="utf-8")):
            used.add(match.group(1))
            seen.add(match.group(1))
    # '...' + '.text' is the tail of a key, not a key.
    missing = sorted(key for key in used
                     if key not in keys and not key.startswith(".") and key.count(".") >= 1)
    unused = sorted(key for key in keys
                    if key not in seen and not any(key.startswith(p) for p in prefixes))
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
