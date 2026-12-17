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
SANS = TTFont(f"{FONTS}/montserrat500.ttf")    # RESIDENCES: Montserrat Medium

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


def mark(x, y, h, gold, line_w=None):
    """The Aurora mark: an arched window with the first light rising inside it.
    (x, y) is the top-left corner, h is the height. Width is h * 0.7."""
    s = h / 56.0
    w = 40 * s
    lw = line_w or 1.6 * s
    r_arch = w / 2
    cx = x + w / 2
    horizon = y + 46 * s
    bottom = y + h
    # Arch outline: straight sides, half-circle top
    arch = (f"M{x:.2f},{bottom:.2f} V{y + r_arch:.2f} "
            f"A{r_arch:.2f},{r_arch:.2f} 0 0 1 {x + w:.2f},{y + r_arch:.2f} V{bottom:.2f} Z")
    sun_r = 8.5 * s
    sun = (f"M{cx - sun_r:.2f},{horizon:.2f} A{sun_r:.2f},{sun_r:.2f} 0 0 1 {cx + sun_r:.2f},{horizon:.2f} Z")
    arcs = []
    for r, op in ((12.5 * s, 0.8), (16.5 * s, 0.5)):
        arcs.append(f'<path d="M{cx - r:.2f},{horizon:.2f} A{r:.2f},{r:.2f} 0 0 1 {cx + r:.2f},{horizon:.2f}" '
                    f'fill="none" stroke="{gold}" stroke-width="{lw * 0.8:.2f}" stroke-opacity="{op}"/>')
    return (f'<g>'
            f'<path d="{arch}" fill="none" stroke="{gold}" stroke-width="{lw:.2f}"/>'
            f'{"".join(arcs)}'
            f'<path d="{sun}" fill="{gold}"/>'
            f'<path d="M{x + 2.5 * s:.2f},{horizon:.2f} H{x + w - 2.5 * s:.2f}" stroke="{gold}" stroke-width="{lw * 0.8:.2f}"/>'
            f'</g>'), w


def svg(width, height, body, bg=None, title="Aurora Residences logo"):
    bgrect = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width:.0f} {height:.0f}" '
            f'width="{width:.0f}" height="{height:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{bgrect}{body}</svg>\n')


def horizontal(word_col, sub_col, gold, bg=None):
    """Mark on the left, AURORA over RESIDENCES on the right."""
    pad = 8
    mh = 56
    m, mw = mark(pad, pad, mh, gold)
    word_d, word_w = text_path(SERIF, "AURORA", 27, tracking=0.34)
    sub_d, sub_w = text_path(SANS, "RESIDENCES", 8.6, tracking=0.52)
    tx = pad + mw + 18
    # centre RESIDENCES under AURORA
    sub_x = tx + (word_w - sub_w) / 2
    body = (m +
            f'<path transform="translate({tx:.2f},{pad + 33:.2f})" d="{word_d}" fill="{word_col}"/>' +
            f'<path transform="translate({sub_x:.2f},{pad + 54:.2f})" d="{sub_d}" fill="{sub_col}"/>')
    return svg(tx + word_w + pad, mh + pad * 2, body, bg)


def stacked(word_col, sub_col, gold, bg=None):
    """Mark on top, wordmark centred below."""
    pad = 10
    word_d, word_w = text_path(SERIF, "AURORA", 27, tracking=0.34)
    sub_d, sub_w = text_path(SANS, "RESIDENCES", 8.6, tracking=0.52)
    W = word_w + pad * 2
    mh = 50
    m, mw = mark((W - mh * 40 / 56) / 2, pad, mh, gold)
    body = (m +
            f'<path transform="translate({pad:.2f},{pad + mh + 40:.2f})" d="{word_d}" fill="{word_col}"/>' +
            f'<path transform="translate({(W - sub_w) / 2:.2f},{pad + mh + 60:.2f})" d="{sub_d}" fill="{sub_col}"/>')
    return svg(W, pad + mh + 60 + pad + 2, body, bg)


def icon(gold, bg):
    """Square mark for a profile picture or app icon."""
    size = 160
    mh = 92
    m, mw = mark((size - mh * 40 / 56) / 2, (size - mh) / 2, mh, gold, line_w=2.6)
    return svg(size, size, m, bg, title="Aurora Residences icon")


files = {
    # For dark backgrounds (the website, dark social posts)
    "aurora-logo-horizontal-dark.svg": horizontal(IVORY, CHAMPAGNE, GOLD),
    "aurora-logo-stacked-dark.svg": stacked(IVORY, CHAMPAGNE, GOLD),
    # For light backgrounds (brochures, letterheads, emails)
    "aurora-logo-horizontal-light.svg": horizontal(NAVY, STONE_DARK, GOLD),
    "aurora-logo-stacked-light.svg": stacked(NAVY, STONE_DARK, GOLD),
    # Icon on a solid background
    "aurora-icon-midnight.svg": icon(GOLD, "#141826"),
    "aurora-icon-ivory.svg": icon(GOLD, IVORY),
}
for name, content in files.items():
    with open(f"{OUT}/{name}", "w") as f:
        f.write(content)
    print(name, len(content))
