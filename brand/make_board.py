"""One-page Aurora Residences brand board: logo, colours, fonts and sample elements.
Saved as SVG, PNG and PDF in the brand folder."""
import cairosvg
from fontTools.ttLib import TTFont
from make_logo import text_path, horizontal, stacked, SERIF, SANS, OUT, GOLD, IVORY, NAVY, CHAMPAGNE, STONE_DARK

SANS_MED = TTFont("/tmp/fonts/montserrat600.ttf")
LIGHT = TTFont("/tmp/fonts/montserrat300.ttf")
MIDNIGHT = "#141826"
STONE = "#A7A29A"
TEAL = "#4E8C82"
LINE = "#2F3550"

W, H = 1600, 1000
parts = []


def t(font, text, size, x, y, fill, tracking=0.0, anchor="start"):
    d, w = text_path(font, text, size, tracking)
    if anchor == "middle":
        x -= w / 2
    elif anchor == "end":
        x -= w
    parts.append(f'<path transform="translate({x:.2f},{y:.2f})" d="{d}" fill="{fill}"/>')
    return w


def label(text, x, y, fill=GOLD):
    t(SANS_MED, text.upper(), 11, x, y, fill, tracking=0.28)


def place(svgtext, cx, cy, scale=1.0):
    """Put a logo SVG from make_logo on the board, centred on (cx, cy)."""
    import re
    vb = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svgtext)
    w, h = float(vb.group(1)) * scale, float(vb.group(2)) * scale
    inner = svgtext.split('</title>', 1)[1].rsplit('</svg>', 1)[0]
    parts.append(f'<g transform="translate({cx - w / 2:.2f},{cy - h / 2:.2f}) scale({scale})">{inner}</g>')


# Background
parts.append(f'<rect width="{W}" height="{H}" fill="{MIDNIGHT}"/>')

# Header
label("Brand board", 64, 76)
t(SERIF, "Aurora Residences", 44, 64, 128, IVORY)
t(LIGHT, "Boutique living in Arjan, Dubai. A fictional project made for a candidate assessment.", 15, 64, 158, STONE)
parts.append(f'<path d="M64 192 H{W - 64}" stroke="{LINE}"/>')

# 1. Logo, text only: AURORA by Vincitore, on dark and on light
label("Logo", 64, 236)
tiles = [
    (64, 420, NAVY, horizontal(IVORY, CHAMPAGNE, GOLD), 1.15),
    (504, 420, IVORY, horizontal(NAVY, STONE_DARK, GOLD), 1.15),
    (944, 286, NAVY, stacked(IVORY, CHAMPAGNE, GOLD), 1.15),
    (1250, 286, IVORY, stacked(NAVY, STONE_DARK, GOLD), 1.15),
]
for x, w, bg, logo, sc in tiles:
    parts.append(f'<rect x="{x}" y="256" width="{w}" height="200" fill="{bg}"/>')
    place(logo, x + w / 2, 356, sc)
t(LIGHT, "Text only, no symbol. AURORA in Montserrat Light, by Vincitore in Montserrat Medium.", 13, 64, 484, STONE)
t(LIGHT, "Keep it small and calm. Minimum height 24 px on screen. Clear space equal to the height of the A.", 13, 64, 504, STONE)

# 2. Colour palette
label("Colours", 64, 556)
swatches = [
    ("Midnight", MIDNIGHT, "Page background", IVORY),
    ("Navy", NAVY, "Panels, light-logo text", IVORY),
    ("Aurora gold", GOLD, "Accent, buttons, logo line", MIDNIGHT),
    ("Champagne", CHAMPAGNE, "Prices, highlights", MIDNIGHT),
    ("Ivory", IVORY, "Text on dark, light pages", MIDNIGHT),
    ("Stone", STONE, "Secondary text", MIDNIGHT),
    ("Aurora teal", TEAL, "Hero glow only", IVORY),
]
sx, sw_, gap = 64, 184, 16
for i, (name, hexc, use, txt) in enumerate(swatches):
    x = sx + i * (sw_ + gap)
    stroke = f' stroke="{LINE}"' if hexc == MIDNIGHT else ""
    parts.append(f'<rect x="{x}" y="576" width="{sw_}" height="120" fill="{hexc}"{stroke}/>')
    t(SANS_MED, hexc, 13, x + 14, 680, txt, tracking=0.06)
    t(SERIF, name, 20, x, 726, IVORY)
    t(LIGHT, use, 12, x, 746, STONE)

# 3. Fonts
parts.append(f'<path d="M64 782 H{W - 64}" stroke="{LINE}"/>')
label("Fonts", 64, 822)
t(SERIF, "Quiet light, above the city.", 40, 64, 872, IVORY)
t(LIGHT, "Headings: Montserrat Light, with SemiBold or Bold for emphasis. Free on Google Fonts.", 13, 64, 898, STONE)
t(LIGHT, "A boutique collection of 180 studios, one and two-bedroom homes.", 16, 64, 936, IVORY)
t(LIGHT, "Text: Montserrat Light and Regular. Arabic: Tajawal, Light to Bold. Labels: SemiBold capitals.", 13, 64, 962, STONE)

# 4. Sample elements: button and price card
label("Elements", 1024, 822)
parts.append(f'<rect x="1024" y="842" width="250" height="50" fill="{GOLD}"/>')
t(SANS_MED, "REGISTER YOUR INTEREST", 12, 1024 + 125, 872, MIDNIGHT, tracking=0.18, anchor="middle")
parts.append(f'<rect x="1024" y="906" width="250" height="50" fill="none" stroke="{GOLD}"/>')
t(SANS_MED, "VIEW FLOOR PLANS", 12, 1024 + 125, 936, GOLD, tracking=0.18, anchor="middle")
parts.append(f'<rect x="1294" y="842" width="242" height="114" fill="#1B2032" stroke="{LINE}"/>')
t(SERIF, "1 Bedroom", 24, 1312, 876, IVORY)
t(LIGHT, "760 to 860 sq ft", 12, 1312, 896, STONE)
t(SANS_MED, "FROM", 10, 1312, 920, STONE, tracking=0.1)
t(SANS_MED, "AED 1,150,000", 20, 1312, 944, CHAMPAGNE)

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
       f'role="img" aria-label="Aurora Residences brand board"><title>Aurora Residences brand board</title>'
       + "".join(parts) + "</svg>\n")

with open(f"{OUT}/aurora-brand-board.svg", "w") as f:
    f.write(svg)
cairosvg.svg2png(bytestring=svg.encode(), write_to=f"{OUT}/aurora-brand-board.png", scale=1.5)
cairosvg.svg2pdf(bytestring=svg.encode(), write_to=f"{OUT}/aurora-brand-board.pdf")
print("board saved")
