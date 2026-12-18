"""Flag repeated long paragraphs and selected claims for editorial review."""
from collections import defaultdict
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
MANUSCRIPT = ROOT / "products/profit-handbook/Manuscript"
CLAIMS = re.compile(r"\b(?:guarantee[ds]?|risk.free|always profitable|will always|certain profit)\b", re.I)


def audit(directory):
    paragraphs = defaultdict(list)
    flags = []
    chapters = sorted(directory.glob("ch[0-9][0-9].md"))
    for chapter in chapters:
        content = chapter.read_text(encoding="utf-8")
        for line, text in enumerate(content.splitlines(), 1):
            if CLAIMS.search(text):
                flags.append({"chapter": chapter.name, "line": line, "text": text})
        for number, paragraph in enumerate(re.split(r"\n\s*\n", content), 1):
            normalized = " ".join(re.findall(r"[a-z0-9]+", paragraph.lower()))
            if len(normalized.split()) >= 40:
                paragraphs[normalized].append({"chapter": chapter.name, "paragraph": number})
    repeats = [locations for locations in paragraphs.values()
               if len({item["chapter"] for item in locations}) > 1]
    return {"chapters": len(chapters), "longParagraphs": sum(map(len, paragraphs.values())),
            "crossChapterExactRepeats": repeats, "claimFlagsForReview": flags,
            "scope": "Internal exact normalized matches and selected English phrases only; human review required"}


if __name__ == "__main__":
    result = audit(MANUSCRIPT)
    if result["chapters"] != 27:
        raise SystemExit("Expected 27 chapters")
    print(json.dumps(result, ensure_ascii=False, indent=2))
