#!/usr/bin/env python3
"""Add a certificate: makes a preview image, copies the file, updates
certificates.json and refreshes the README list.

Example
-------
python scripts/add_cert.py ~/Downloads/azure-fundamentals.pdf \
    --title "Microsoft Azure Fundamentals (AZ-900)" \
    --issuer "Microsoft" \
    --date 2026-03-14 \
    --category azure \
    --tags "Azure,Cloud"

Requires:  pip install -r scripts/requirements.txt
"""
import argparse
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "certificates.json"
CERT_DIR = ROOT / "assets" / "certs"
MAX_SIDE = 1600


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:70]


def render_pdf_page(path, page=0, zoom=2.2):
    import pymupdf  # PyMuPDF

    doc = pymupdf.open(path)
    pix = doc[page].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
    return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)


def autocrop(img, pad=28, tol=12):
    """Trim white margins around a certificate."""
    white = Image.new("RGB", img.size, (255, 255, 255))
    mask = ImageChops.difference(img, white).convert("L").point(lambda p: 255 if p > tol else 0)
    box = mask.getbbox()
    if not box:
        return img
    l, t, r, b = box
    return img.crop((max(l - pad, 0), max(t - pad, 0), min(r + pad, img.width), min(b + pad, img.height)))


def make_preview(src, dest, page=0, crop_fraction=None, trim=True):
    """Write a web-sized JPEG preview of a PDF page or image."""
    src = Path(src)
    if src.suffix.lower() == ".pdf":
        img = render_pdf_page(src, page)
    else:
        img = Image.open(src).convert("RGB")
    if crop_fraction:
        x0, y0, x1, y1 = crop_fraction
        w, h = img.size
        img = img.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y1 * h)))
    elif trim:
        img = autocrop(img)
    img.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    Path(dest).parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, "JPEG", quality=82, optimize=True, progressive=True)


def load():
    return json.loads(DATA.read_text(encoding="utf-8"))


def save(data):
    DATA.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description="Add a certificate to the site.")
    ap.add_argument("file", help="PDF or image of the certificate")
    ap.add_argument("--title", required=True)
    ap.add_argument("--issuer", required=True)
    ap.add_argument("--date", required=True, help="YYYY-MM-DD (or YYYY-MM, or YYYY)")
    ap.add_argument("--category", required=True, help="a category id from certificates.json")
    ap.add_argument("--tags", default="", help="comma separated, e.g. 'Siemens,TIA Portal'")
    ap.add_argument("--duration", default="")
    ap.add_argument("--credential-id", default="")
    ap.add_argument("--description", default="")
    ap.add_argument("--id", default="", help="optional slug; defaults to the title")
    ap.add_argument("--page", type=int, default=1, help="PDF page to preview (1-based)")
    ap.add_argument("--no-readme", action="store_true", help="skip README refresh")
    a = ap.parse_args()

    if not re.fullmatch(r"\d{4}(-\d{2}(-\d{2})?)?", a.date):
        sys.exit("Date must look like 2026-03-14, 2026-03 or 2026.")

    data = load()
    cats = {c["id"] for c in data["categories"]}
    if a.category not in cats:
        sys.exit(f"Unknown category '{a.category}'. Choose one of: {', '.join(sorted(cats))}\n"
                 "or add a new one to the 'categories' list in certificates.json first.")

    cid = a.id or slugify(a.title)
    if any(c["id"] == cid for c in data["certificates"]):
        sys.exit(f"A certificate with id '{cid}' already exists. Use --id to pick another.")

    src = Path(a.file).expanduser()
    if not src.exists():
        sys.exit(f"File not found: {src}")

    CERT_DIR.mkdir(parents=True, exist_ok=True)
    preview = CERT_DIR / f"{cid}.jpg"
    original = CERT_DIR / f"{cid}{src.suffix.lower()}"
    make_preview(src, preview, page=a.page - 1)
    if original != preview:
        shutil.copyfile(src, original)

    entry = {
        "id": cid,
        "title": a.title,
        "issuer": a.issuer,
        "date": a.date,
        "category": a.category,
        "tags": [t.strip() for t in a.tags.split(",") if t.strip()],
        "image": f"assets/certs/{preview.name}",
        "file": f"assets/certs/{original.name}",
    }
    if a.duration:
        entry["duration"] = a.duration
    if a.credential_id:
        entry["credentialId"] = a.credential_id
    if a.description:
        entry["description"] = a.description

    data["certificates"].insert(0, entry)
    save(data)
    print(f"Added '{a.title}' ({a.date}).")

    if not a.no_readme:
        sys.path.insert(0, str(Path(__file__).parent))
        import build_readme
        build_readme.main()
    print("Commit and push to publish:  git add -A && git commit -m 'Add certificate' && git push")


if __name__ == "__main__":
    main()
