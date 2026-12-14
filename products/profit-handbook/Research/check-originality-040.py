#!/usr/bin/env python3
"""Compare public text supplied locally with unpublished source. No network access.
Run: python Research/check-originality-040.py /path/to/public-extracts/*.txt
"""
import argparse
import hashlib
import re
import unicodedata
from pathlib import Path

arg = argparse.ArgumentParser()
arg.add_argument("public", nargs="+", type=Path)
opt = arg.parse_args()
root = Path(__file__).resolve().parents[1]
paths = sorted((root / "Manuscript").glob("ch[0-9][0-9].md")) + [
    root / "Manuscript" / x for x in ("front.md", "appendices.md", "notes.md")
] + [root / "Worksheets" / "Toolkit Guide.md"]

def norm(s):
    s = re.sub(r"\]\([^\n)]*\)", "]", s)
    s = re.sub(r"(?m)^#+.*\n", lambda m:m.group(0).lstrip("#"), s)
    return unicodedata.normalize("NFKC", s).casefold().replace("’", "'")

def shingles(text, n):
    # No contiguous match invented between unrelated paragraphs/list fragments.
    out=set()
    for segment in re.split(r"\n\s*\n|\x0c", norm(text)):
        words=re.findall(r"[^\W_]+(?:'[^\W_]+)?", segment)
        out.update(zip(*(words[i:] for i in range(n))))
    return out

source = {}
for p in paths:
    d=p.read_bytes()
    print("manuscript",p.relative_to(root),hashlib.sha256(d).hexdigest())
    source[p]=d.decode()
for n in [8,12]:
    m={p:shingles(s,n) for p,s in source.items()}
    left=set().union(*m.values())
    print(f"n={n} manuscript-shingles={len(left)} documents={len(m)}")
    for p in opt.public:
        d=p.read_bytes()
        right=shingles(d.decode(),n)
        common=left&right
        print(f"{p.name} bytes={len(d)} sha256={hashlib.sha256(d).hexdigest()} distinct={len(right)} overlaps={len(common)}")
        for phrase in sorted(common):
            print("  ", ", ".join(j.name for j,q in m.items() if phrase in q), "|", " ".join(phrase))
