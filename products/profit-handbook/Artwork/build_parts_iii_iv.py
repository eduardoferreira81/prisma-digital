"""Generate edit-friendly SVG figures for chapters 11–20; no outside assets."""
from pathlib import Path
from html import escape

OUT = Path(__file__).resolve().parent / "parts-iii-iv"
OUT.mkdir(exist_ok=True)
NAVY, TEXT, SOFT = "#102339", "#172D43", "#46617D"
BG, LIGHT, RULE = "#FAFCFF", "#EBF2FA", "#B8C9DA"
BLUE, TEAL, RED = "#164D93", "#00645F", "#9C4035"


class Figure:
    def __init__(self, ident, title, desc):
        self.ident = ident
        self.parts = ['<svg xmlns="http://www.w3.org/2000/svg" width="900" height="390" viewBox="0 0 900 390" role="img" aria-labelledby="title desc">',
                      f'<title id="title">{escape(title)}</title><desc id="desc">{escape(desc)}</desc>']
        self.rect(0, 0, 900, 390, BG)
        self.rect(0, 0, 900, 6, BLUE)
        self.txt(30, 39, ident, color=BLUE, size=15, weight="700")
        self.txt(30, 77, title, size=30, weight="700")

    def line(self, x, y, x2, y2, color=RULE, width=2, dashed=False):
        dash = ' stroke-dasharray="6 5"' if dashed else ""
        self.parts.append(f'<line x1="{x}" y1="{y}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{width}"{dash}/>')

    def rect(self, x, y, w, h, fill, r=0):
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"/>')

    def txt(self, x, y, text, color=TEXT, size=21, weight="400", anchor="start"):
        self.parts.append(f'<text x="{x}" y="{y}" fill="{color}" font-family="Liberation Sans, Arial, sans-serif" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{escape(text)}</text>')

    def note(self, text):
        self.line(30, 338, 870, 338)
        self.txt(30, 367, text, color=SOFT, size=15)

    def bars(self, rows, maxval=None):
        maxval = maxval or max(value for _, value, _ in rows)
        for i, (label, value, shown) in enumerate(rows):
            y = 126 + i * (190 / len(rows))
            self.txt(30, y+19, label, size=17)
            self.rect(265, y, 465, 23, LIGHT, 4)
            self.rect(265, y, round(465 * value / maxval, 1), 23, TEAL if i == 0 else BLUE, 4)
            self.txt(865, y+19, shown, size=19, weight="700", anchor="end")

    def boxes(self, boxes):
        margin, gap = 30, 19
        w = (900 - 2 * margin - (len(boxes) - 1) * gap) / len(boxes)
        for i, (num, head, *lines) in enumerate(boxes):
            x = margin + i * (w + gap)
            self.rect(x, 123, w, 175, LIGHT, 10)
            self.txt(x+13, 152, num, color=BLUE, size=15, weight="700")
            self.txt(x+13, 191, head, size=18, weight="700")
            for j, line in enumerate(lines):
                self.txt(x+13, 223 + 22*j, line, size=14, color=TEXT)

    def timeline(self, values, labels=None, zero=True):
        points = []
        maximum, minimum = max(0, max(values)), min(0, min(values))
        span = maximum - minimum
        y = lambda v: round(132 + (maximum - v) / span * 140, 1)
        self.line(73, y(0), 834, y(0), SOFT, 1.5, True)
        self.txt(68, y(0)+5, "$0", size=14, anchor="end")
        for i, (v, lab) in enumerate(zip(values, labels or [f"Week {j}" for j in range(len(values))])):
            x = round(110 + 680 * i / (len(values)-1), 1)
            sy = y(v)
            if points:
                self.line(*points[-1], x, sy, BLUE, 3)
            points.append((x, sy))
            self.txt(x, 323, lab, size=15, anchor="middle")
        for (x, sy), v in zip(points, values):
            c = RED if v < 0 else TEAL
            if v < 0:
                self.parts.append(f'<path d="M {x} {sy-6} L {x+6} {sy} L {x} {sy+6} L {x-6} {sy} Z" fill="{c}"/>')
            else:
                self.parts.append(f'<circle cx="{x}" cy="{sy}" r="5" fill="{c}"/>')
            label = f"${abs(v):,}"
            self.txt(x, sy + (24 if v < 0 else -12), f"−{label}" if v < 0 else label,
                     color=c, size=16, weight="700", anchor="middle")

    def save(self):
        (OUT / f"{self.ident}.svg").write_text("\n".join(self.parts+["</svg>"])+"\n", encoding="utf-8")


f = Figure("FIG-14A", "Compare quotes on the same scope", "A $4,000 tile quote becomes $4,750 after $480 of labor and $270 of supplies, compared with $4,600 for the complete scope.")
f.bars([("Prep included", 4600, "$4,600"), ("Prep excluded; normalized", 4750, "$4,750")], 5000)
f.note("Normalized: $4,000 subcontractor quote + $480 internal labor + $270 supplies.")
f.save()

f = Figure("FIG-18A", "Payment order changes the shortfall", "When expenses clear first, a $3,000 starting receipt and cumulative payment of $14,000 create a shortfall of $11,000 before the second receipt creates a $2,000 closing shortfall.")
f.timeline([3000,-4000,-11000,-2000], ["Before work","After first costs","Before receipt","After receipt"])
f.note("Scenario: expenses clear before the week 2 receipt. Weekly totals hide the lower interim balance.")
f.save()

f = Figure("FIG-20A", "Size the reserve to the low point", "The cumulative stress forecast falls from zero to negative $6,000, negative $8,500, negative $4,500, and negative $2,000 over four weeks.")
f.timeline([0,-6000,-8500,-4500,-2000])
f.note("$8,500 fills the deepest gap; a $3,000 operating buffer makes the starting target $11,500.")
f.save()
