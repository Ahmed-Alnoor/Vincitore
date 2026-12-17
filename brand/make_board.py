"""One-page Aurora Residences brand board: logo, colours, fonts and sample elements.
Saved as SVG, PNG and PDF in the brand folder."""
import cairosvg
from fontTools.ttLib import TTFont
from make_logo import text_path, mark, SERIF, SANS, OUT, GOLD, IVORY, NAVY, CHAMPAGNE, STONE_DARK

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


def wordmark(x, y, word_col, sub_col, scale=1.0):
    m, mw = mark(x, y, 56 * scale, GOLD)
    parts.append(m)
    tx = x + mw + 18 * scale
    ww = t(SERIF, "AURORA", 27 * scale, tx, y + 33 * scale, word_col, tracking=0.34)
    _, sw = text_path(SANS, "RESIDENCES", 8.6 * scale, 0.52)
    t(SANS, "RESIDENCES", 8.6 * scale, tx + (ww - sw) / 2, y + 54 * scale, sub_col, tracking=0.52)


# Background
parts.append(f'<rect width="{W}" height="{H}" fill="{MIDNIGHT}"/>')

# Header
label("Brand board", 64, 76)
t(SERIF, "Aurora Residences", 44, 64, 128, IVORY)
t(LIGHT, "Boutique living in Arjan, Dubai. A fictional project made for a candidate assessment.", 15, 64, 158, STONE)
parts.append(f'<path d="M64 192 H{W - 64}" stroke="{LINE}"/>')

# 1. Logo on dark and on light, plus icons
label("Logo", 64, 236)
parts.append(f'<rect x="64" y="256" width="460" height="200" fill="{NAVY}"/>')
wordmark(64 + 70, 256 + 64, IVORY, CHAMPAGNE, 1.15)
parts.append(f'<rect x="544" y="256" width="460" height="200" fill="{IVORY}"/>')
wordmark(544 + 70, 256 + 64, NAVY, STONE_DARK, 1.15)
# icons
parts.append(f'<rect x="1024" y="256" width="200" height="200" fill="{NAVY}"/>')
m, _ = mark(1024 + 100 - 80 * 40 / 56 / 2, 256 + 60, 80, GOLD, line_w=2.4)
parts.append(m)
parts.append(f'<rect x="1244" y="256" width="200" height="200" fill="{IVORY}"/>')
m, _ = mark(1244 + 100 - 80 * 40 / 56 / 2, 256 + 60, 80, GOLD, line_w=2.4)
parts.append(m)
t(LIGHT, "The mark is an arched window with the first light rising inside it: a home, and a new day.", 13, 64, 484, STONE)
t(LIGHT, "Keep it small and calm. Minimum height 24 px on screen. Clear space equal to the mark's width.", 13, 64, 504, STONE)

# 2. Colour palette
label("Colours", 64, 556)
swatches = [
    ("Midnight", MIDNIGHT, "Page background", IVORY),
    ("Navy", NAVY, "Panels, light-logo text", IVORY),
    ("Aurora gold", GOLD, "Accent, buttons, mark", MIDNIGHT),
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
