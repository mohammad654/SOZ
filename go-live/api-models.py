"""Phase angular: does every API model in the frontend hold the fields of its Java record?

Reads the record components out of the Java sources and the interface fields out of
frontend/src/app/core/api/*.models.ts, matches them by name and prints only what differs.
A name that exists on one side only is left alone: not every record travels to the browser.
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
JAVA = ROOT / "backend" / "src" / "main" / "java"
MODELS = ROOT / "frontend" / "src" / "app" / "core" / "api"

RECORD = re.compile(r"\brecord\s+([A-Z][A-Za-z0-9]*)\s*\(", re.S)
ANNOTATION = re.compile(r"@[A-Za-z]+\s*(?:\([^()]*\))?")
COMMENT = re.compile(r"/\*.*?\*/|//[^\n]*", re.S)
INTERFACE = re.compile(r"export\s+interface\s+([A-Z][A-Za-z0-9]*)\s*\{([^}]*)\}", re.S)
MEMBER = re.compile(r"^\s*(?:readonly\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\??\s*:", re.M)


def balanced(text, opening):
    """The text between a record's brackets, counting the brackets inside it."""
    depth = 0
    for index in range(opening, len(text)):
        if text[index] == "(":
            depth += 1
        elif text[index] == ")":
            depth -= 1
            if depth == 0:
                return text[opening + 1:index]
    return None


def components(body):
    """The names of a record's parts: annotations away, and a comma inside <> is no comma."""
    body = ANNOTATION.sub(" ", COMMENT.sub(" ", body))
    parts, depth, start = [], 0, 0
    for index, letter in enumerate(body):
        if letter in "<(":
            depth += 1
        elif letter in ">)":
            depth -= 1
        elif letter == "," and depth == 0:
            parts.append(body[start:index])
            start = index + 1
    parts.append(body[start:])
    names = []
    for part in parts:
        words = re.findall(r"[A-Za-z_][A-Za-z0-9_]*", part)
        if words:
            names.append(words[-1])
    return names


def java_records():
    found = {}
    for path in JAVA.rglob("*.java"):
        text = path.read_text(encoding="utf-8")
        for match in RECORD.finditer(text):
            body = balanced(text, match.end() - 1)
            if body is None:
                continue
            found.setdefault(match.group(1), []).append((path.name, components(body)))
    return found


def ts_interfaces():
    found = {}
    for path in MODELS.glob("*.models.ts"):
        text = path.read_text(encoding="utf-8")
        for match in INTERFACE.finditer(text):
            found.setdefault(match.group(1),
                             (path.name, MEMBER.findall(match.group(2))))
    return found


def main():
    records = java_records()
    interfaces = ts_interfaces()
    every_record = [(file, fields) for name in records for file, fields in records[name]]
    shared = sorted(set(records) & set(interfaces))
    bad = 0
    print(f"java records: {len(records)}  frontend models: {len(interfaces)}  same name: {len(shared)}")
    for name in shared:
        ts_file, ts_fields = interfaces[name]
        # The same simple name can belong to more than one record (an admin row and a public one),
        # so the model is held against each of them and judged by the nearest.
        best = None
        for java_file, java_fields in records[name]:
            only_java = [f for f in java_fields if f not in ts_fields]
            only_ts = [f for f in ts_fields if f not in java_fields]
            score = len(only_java) + len(only_ts)
            if best is None or score < best[0]:
                best = (score, java_file, only_java, only_ts)
        score, java_file, only_java, only_ts = best
        if score:
            # A record nested in a Dto class is called Detail or Summary, not AuthorDetail, so a
            # model that matches such a record field for field is matched after all.
            twin = next((file for file, fields in every_record
                         if list(fields) == list(ts_fields)), None)
            if twin:
                continue
            bad += 1
            print(f"-- {name} ({java_file} vs {ts_file})")
            if only_java:
                print(f"   only in the record : {', '.join(only_java)}")
            if only_ts:
                print(f"   only in the model  : {', '.join(only_ts)}")
    # And then the other way round: every model the frontend reads must be the picture of a
    # record, whatever either of them is called.
    field_sets = {tuple(fields) for _, fields in every_record}
    nameless = sorted(name for name, (_, fields) in interfaces.items()
                      if tuple(fields) not in field_sets)
    print(f"-- models that differ: {bad}")
    print(f"-- models without a record that holds the same fields: {len(nameless)}")
    for name in nameless:
        print(f"   {name}: {', '.join(interfaces[name][1])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
