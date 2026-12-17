"""Builds the Aurora Residences logo files as SVG, with all lettering turned into paths
so the files look the same everywhere, without the fonts installed."""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONTS = "/tmp/fonts"
OUT = "/mnt/project-files/vincitore/brand"
os.makedirs(OUT, exist_ok=True)

SERIF = TTFont(f"{FONTS}/montserrat300.ttf")   # wordmark: Montserrat Light
SANS = TTFont(f"{FONTS}/montserrat500.ttf")    # "by Vincitore": Montserrat Medium

GOLD = "#B79A5B"
IVORY = "#F4EFE6"
NAVY = "#22283E"
CHAMPAGNE = "#E5D3A8"
STONE_DARK = "#6B6F80"


def text_path(font, text, size, tracking=0.0):
    """Return (svg path d, advance width) for text set at `size` px, baseline at y=0.
    tracking is extra space after each letter, in em."""
    upm = font["head"].unitsPerEm
    scale = size / upm
    cmap = font.getBestCmap()
    gs = font.getGlyphSet()
    hmtx = font["hmtx"]
    x = 0.0
    parts = []
    for i, ch in enumerate(text):
        gname = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        tpen = TransformPen(pen, (scale, 0, 0, -scale, x, 0))
        gs[gname].draw(tpen)
        d = pen.getCommands()
        if d:
            parts.append(d)
        x += hmtx[gname][0] * scale
        if i < len(text) - 1:
            x += tracking * size
    return " ".join(parts), x


def svg(width, height, body, bg=None, title="Aurora by Vincitore logo"):
    bgrect = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {height:.0f}" '
            f'width="{width:.0f}" height="{height:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{bgrect}{body}</svg>\n')



WORD = ("AURORA", 30, 0.34)
SUB = ("by Vincitore", 10.5, 0.06)


def horizontal(word_col, sub_col, rule_col, bg=None):
    """AURORA, a thin upright line, then by Vincitore, all on one line."""
    pad = 10
    word_d, word_w = text_path(SERIF, *WORD)
    sub_d, sub_w = text_path(SANS, *SUB)
    base = pad + 30          # baseline of AURORA (cap height ~21px at 30px)
    gap = 16
    rule_x = pad + word_w + gap
    sub_x = rule_x + gap
    body = (f'<path transform="translate({pad:.2f},{base:.2f})" d="{word_d}" fill="{word_col}"/>'
            f'<path d="M{rule_x:.2f},{base - 22:.2f} V{base + 1:.2f}" stroke="{rule_col}" stroke-width="1"/>'
            f'<path transform="translate({sub_x:.2f},{base - 7:.2f})" d="{sub_d}" fill="{sub_col}"/>')
    return svg(sub_x + sub_w + pad, base + pad + 2, body, bg)


def stacked(word_col, sub_col, rule_col, bg=None):
    """AURORA, with by Vincitore centred under it."""
    pad = 10
    word_d, word_w = text_path(SERIF, *WORD)
    sub_d, sub_w = text_path(SANS, *SUB)
    W = word_w + pad * 2
    base = pad + 22
    body = (f'<path transform="translate({pad:.2f},{base:.2f})" d="{word_d}" fill="{word_col}"/>'
            f'<path transform="translate({(W - sub_w) / 2:.2f},{base + 19:.2f})" d="{sub_d}" fill="{sub_col}"/>')
    return svg(W, base + 19 + pad + 2, body, bg)


files = {
    # For dark backgrounds (the website, dark social posts)
    "aurora-logo-horizontal-dark.svg": horizontal(IVORY, CHAMPAGNE, GOLD),
    "aurora-logo-stacked-dark.svg": stacked(IVORY, CHAMPAGNE, GOLD),
    # For light backgrounds (brochures, letterheads, emails)
    "aurora-logo-horizontal-light.svg": horizontal(NAVY, STONE_DARK, GOLD),
    "aurora-logo-stacked-light.svg": stacked(NAVY, STONE_DARK, GOLD),
}
for name, content in files.items():
    with open(f"{OUT}/{name}", "w") as f:
        f.write(content)
    print(name, content[:170])
