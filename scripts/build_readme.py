#!/usr/bin/env python3
"""Rebuild the certificate list in README.md from certificates.json.

Only the text between the CERTS:START / CERTS:END markers is replaced, so
you can edit the rest of the README freely.
Runs automatically on GitHub whenever certificates.json changes.
"""
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "certificates.json"
README = ROOT / "README.md"
START, END = "<!-- CERTS:START -->", "<!-- CERTS:END -->"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

TEMPLATE = """# {name} · Certificates

{start}
{end}

<details>
<summary>Adding a certificate</summary>

```bash
pip install -r scripts/requirements.txt
python scripts/add_cert.py path/to/certificate.pdf \\
  --title "Certificate name" --issuer "Issuer" \\
  --date 2026-03-14 --category plc --tags "Siemens,TIA Portal"   # or: data, engineering, business
git add -A && git commit -m "Add certificate" && git push
```

Or edit `certificates.json` by hand and drop the files in `assets/certs/`.
This list refreshes itself on every push.

</details>
"""


def fmt(date: str) -> str:
    parts = [int(p) for p in date.split("-")]
    if len(parts) == 3:
        return f"{parts[2]} {MONTHS[parts[1] - 1]} {parts[0]}"
    if len(parts) == 2:
        return f"{MONTHS[parts[1] - 1]} {parts[0]}"
    return str(parts[0])


def key(date: str) -> str:
    p = date.split("-") + ["01", "01"]
    return "-".join(p[:3])


def site_url() -> str:
    repo = os.environ.get("GITHUB_REPOSITORY", "")
    if "/" not in repo:
        return "https://&lt;username&gt;.github.io/&lt;repository&gt;/"
    owner, name = repo.split("/", 1)
    host = f"https://{owner.lower()}.github.io"
    return f"{host}/" if name.lower() == f"{owner.lower()}.github.io" else f"{host}/{name}/"


def build_block(data: dict) -> str:
    certs = data["certificates"]
    order = [c["id"] for c in data["categories"]]
    labels = {c["id"]: c["label"] for c in data["categories"]}
    for c in certs:  # categories used but not declared still get listed
        if c["category"] not in labels:
            labels[c["category"]] = c["category"].title()
            order.append(c["category"])

    url = site_url()
    link = f"[{url}]({url})" if url.startswith("https://") and "&lt;" not in url else url
    latest = max(certs, key=lambda c: key(c["date"]))
    used = {c["category"] for c in certs}
    lines = [
        f"**Live site:** {link}",
        "",
        f"{len(certs)} certificates across {len(used)} fields. "
        f"Latest: {latest['title']} ({fmt(latest['date'])}).",
        "",
    ]
    for cat in order:
        items = sorted((c for c in certs if c["category"] == cat), key=lambda c: key(c["date"]), reverse=True)
        if not items:
            continue
        lines.append(f"### {labels[cat]}")
        lines.extend(f"- {c['title']} ({fmt(c['date'])})" for c in items)
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    block = build_block(data)
    if README.exists():
        text = README.read_text(encoding="utf-8")
    else:
        name = data.get("profile", {}).get("name", "My")
        text = TEMPLATE.format(name=name, start=START, end=END)
    if START not in text or END not in text:
        text = text.rstrip() + f"\n\n{START}\n{END}\n"
    head, rest = text.split(START, 1)
    _, tail = rest.split(END, 1)
    README.write_text(f"{head}{START}\n{block}{END}{tail}", encoding="utf-8")
    print("README.md updated.")


if __name__ == "__main__":
    main()
