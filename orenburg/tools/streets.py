"""Joins tools/streets/*.json into data/streets.json, which the game loads."""
import glob, json, os
here = os.path.dirname(os.path.abspath(__file__))
out, seen = [], set()
for path in sorted(glob.glob(f"{here}/streets/*.json"), key=lambda p: ("sovetskaya" not in p, p)):  # the best researched street wins where they overlap
    for b in json.load(open(path, encoding="utf-8")):
        key = tuple(b["at"])
        if key in seen: continue
        seen.add(key)
        out.append({k: v for k, v in b.items() if k not in ("source", "sure", "name") and v not in (None, False)})
with open(f"{here}/../data/streets.json", "w", encoding="utf-8") as f:
    f.write("[\n" + ",\n".join(json.dumps(b, ensure_ascii=False, separators=(",", ":")) for b in out) + "\n]\n")
print(len(out))
