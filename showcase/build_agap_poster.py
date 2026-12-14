"""Build the labeled 24 x 60 inch AGAP poster or an earlier photo version."""

from pathlib import Path
import argparse
import fitz


ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "poster_assets"
OUT = ROOT / "poster_output"
OUT.mkdir(exist_ok=True)
parser = argparse.ArgumentParser(description=__doc__)
versions = parser.add_mutually_exclusive_group()
versions.add_argument("--original", action="store_true")
versions.add_argument("--clean", action="store_true")
args = parser.parse_args()
labeled = not (args.original or args.clean)
suffix, filename = (("_labeled", "full_setup_cutout.png") if labeled else
                    ("_clean", "full_setup_clean.png") if args.clean else
                    ("", "full_setup_00047.jpg"))
setup_photo = ASSETS / filename
stem = "AGAP_UIT_Project_Show_2026" + suffix

W, H = 24 * 72, 60 * 72
TEAL = (0.055, 0.47, 0.52)
DEEP = (0.035, 0.19, 0.24)
INK = (0.095, 0.18, 0.22)
MUTED = (0.30, 0.40, 0.44)
PALE = (0.89, 0.96, 0.97)
GOLD = (0.86, 0.62, 0.29)
WHITE = (1, 1, 1)

doc = fitz.open()
page = doc.new_page(width=W, height=H)
page.insert_font(fontname="Arial", fontfile=r"C:\Windows\Fonts\arial.ttf")
page.insert_font(fontname="ArialBold", fontfile=r"C:\Windows\Fonts\arialbd.ttf")
page.insert_font(fontname="TimesBold", fontfile=r"C:\Windows\Fonts\timesbd.ttf")


def rect(x0, y0, x1, y1, fill, stroke=None, width=1):
    page.draw_rect(fitz.Rect(x0, y0, x1, y1), color=stroke, fill=fill, width=width)


def line(x0, y0, x1, y1, color, width=1):
    page.draw_line(fitz.Point(x0, y0), fitz.Point(x1, y1), color=color, width=width)


def txt(x, y, s, size, color=INK, bold=False, font=None):
    page.insert_text((x, y), s, fontname=font or ("ArialBold" if bold else "Arial"),
                     fontsize=size, color=color)


def photo(path, box):
    page.insert_image(fitz.Rect(*box), filename=str(path), keep_proportion=False)


# Pale, nearly white background adapted from the supplied UIT template.
for i in range(80):
    t = max(0, (i - 33) / 46) if labeled else i / 79
    color = (1 - .09 * t, 1 - .025 * t, 1 - .015 * t)
    rect(0, H * i / 80, W, H * (i + 1) / 80 + 1, color)

# Template-inspired network motif and corner rings.
network = [(680, 0), (780, 84), (915, 25), (1080, 115), (1180, 20),
           (1370, 145), (1550, 40), (1680, 185), (1460, 275),
           (1250, 220), (1050, 300), (850, 230)]
edges = [(0,1),(1,2),(1,11),(2,3),(3,4),(3,10),(4,5),(5,6),
         (5,9),(6,7),(7,8),(8,9),(9,10),(10,11)]
for a, b in edges:
    line(*network[a], *network[b], (0.80, 0.88, 0.89), 2.2)
for x, y in network:
    page.draw_circle((x, y), 6, color=(0.72, 0.83, 0.85), fill=WHITE, width=2)
for x in (68, W-68):
    for y in (68, H-68):
        page.draw_circle((x, y), 15, color=(0.63, 0.72, 0.74), width=2.5)

# Rebuild the low resolution template header as vector text and shapes.
page.draw_polyline([(155, 74), (238, 157), (155, 240), (72, 157)],
                   color=TEAL, fill=TEAL, closePath=True)
page.draw_polyline([(155, 94), (218, 157), (155, 220), (92, 157)],
                   color=WHITE, width=4, closePath=True)
txt(107, 177, "UiT", 62, WHITE, font="TimesBold")
txt(282, 137, "UNIVERSITY", 65, INK)
line(287, 170, 497, 170, TEAL, 2)
line(550, 170, 670, 170, TEAL, 2)
txt(502, 180, "of", 35, INK)
txt(284, 229, "INFORMATION TECHNOLOGY", 32, INK)

page.draw_polyline([(1310, 88), (1630, 88), (1630, 253), (1255, 253)],
                   color=TEAL, fill=TEAL, closePath=True)
line(1242, 259, 1310, 85, GOLD, 7)
txt(1352, 161, "PROJECT", 49, WHITE, bold=True)
txt(1352, 217, "SHOW 2026", 43, WHITE, bold=True)

# Title and key sentence.
rect(90, 405, 106, 717, TEAL)
txt(155, 553, "AGAP", 182, DEEP, bold=True)
txt(160, 644, "ARDUINO GUITAR AUTO PLAYER", 66, TEAL, bold=True)
txt(160, 710, "A real guitar, automated fretting and plucking", 41, MUTED)

if labeled:
    # The laptop reaches the right trim. Keep extra white space at the guitar end.
    left, top = 56, 806
    page.insert_image(fitz.Rect(left, top, W, top + 941), filename=str(setup_photo))
    bold_face = fitz.Font(fontfile=r"C:\Windows\Fonts\arialbd.ttf")

    def callout(number, label, x, y, elbow, target):
        # Anchor coordinates are measured in the transparent source photograph.
        tip = (left + target[0], top + target[1])
        path = [(x, y + (42 if y < 1000 else -42)), (x, elbow), tip]
        for color, width in [(WHITE, 11), (TEAL, 5)]:
            page.draw_polyline(path, color=color, width=width, lineJoin=1, lineCap=1)
        page.draw_circle(tip, 13, color=WHITE, fill=TEAL, width=5)
        tx = x - (bold_face.text_length(label, fontsize=42) + 86) / 2
        page.draw_circle((tx + 33, y), 33, color=None, fill=TEAL)
        txt(tx + 33 - bold_face.text_length(str(number), fontsize=40)/2,
            y + 14, str(number), 40, WHITE, bold=True)
        txt(tx + 86, y + 15, label, 42, DEEP, bold=True)

    callout(1, "Servo picks", 347, 834, 923, (418, 290))
    callout(2, "Fret solenoids", 884, 834, 910, (1060, 265))
    callout(3, "Control laptop", 1401, 834, 918, (1586, 281))
    callout(4, "Power supply", 309, 1764, 1638, (420, 655))
    callout(5, "Arduino Mega 2560", 842, 1764, 1634, (838, 674))
    callout(6, "Breadboard wiring", 1398, 1764, 1470, (1059, 537))
    rect(96, 1880, 110, 2040, TEAL)
    txt(152, 1940, "Choose a chord. The Arduino finds a shape the guitar can play.", 45, INK)
    txt(152, 2009, "Solenoids press the strings and six servo picks pluck them.", 45, INK)
else:
    hero = (96, 812, 1632, 1676)
    rect(86, 802, 1642, 1686, WHITE, (0.75, 0.86, 0.88), 3)
    page.insert_image(fitz.Rect(*hero), filename=str(setup_photo), keep_proportion=True)
    rect(96, 1600, 1632, 1676, DEEP)
    txt(128, 1653, "THE COMPLETE BENCH SETUP", 40, WHITE, bold=True)
    rect(96, 1757, 1632, 2052, WHITE, (0.78, 0.87, 0.89), 2)
    rect(96, 1757, 113, 2052, TEAL)
    txt(157, 1833, "THE IDEA", 49, TEAL, bold=True)
    txt(157, 1907, "Choose a chord. AGAP finds a playable shape on its installed frets,", 39, INK)
    txt(157, 1965, "presses the strings with solenoids, then plucks them with servos.", 39, INK)

# Four stage system diagram.
txt(96, 2175, "HOW IT WORKS", 57, DEEP, bold=True)
line(96, 2206, 1632, 2206, TEAL, 4)
cards = [
    ("01", "CHOOSE", "Select a chord", "from the controls"),
    ("02", "SOLVE", "Find a fingering", "on installed frets"),
    ("03", "FRET", "Drive ten installed", "solenoid channels"),
    ("04", "PLUCK", "Six servo picks", "sound the strings"),
]
cw, gap = 357, 36
for i, (num, title, a, b) in enumerate(cards):
    x = 96 + i * (cw + gap)
    rect(x, 2260, x+cw, 2595, WHITE, (0.73, 0.84, 0.86), 2)
    rect(x, 2260, x+cw, 2280, TEAL)
    txt(x+29, 2357, num, 72, TEAL, bold=True)
    txt(x+29, 2424, title, 43, DEEP, bold=True)
    txt(x+29, 2494, a, 30, INK)
    txt(x+29, 2540, b, 30, INK)
    if i < 3:
        line(x+cw+6, 2426, x+cw+gap-8, 2426, GOLD, 7)

# Two supporting physical detail photos.
txt(96, 2715, "BUILT AROUND THE GUITAR", 57, DEEP, bold=True)
line(96, 2746, 1632, 2746, TEAL, 4)
for x, path, title, subtitle in [
    (96, ASSETS / "fret_detail_00045.jpg", "FRET MECHANISM", "Installed solenoids press the strings."),
    (878, ASSETS / "servo_detail_00041.jpg", "PLUCKING MECHANISM", "Servo picks act on individual strings."),
]:
    rect(x-4, 2792, x+754, 3385, WHITE, (0.73, 0.84, 0.86), 2)
    photo(path, (x+8, 2804, x+742, 3217))
    txt(x+23, 3282, title, 39, TEAL, bold=True)
    txt(x+23, 3343, subtitle, 29, INK)

# Honest current status without confusing simulation with musical validation.
rect(96, 3465, 1632, 3910, PALE, (0.70, 0.84, 0.86), 2)
rect(96, 3465, 113, 3910, TEAL)
txt(156, 3546, "CURRENT BUILD", 50, DEEP, bold=True)
txt(156, 3629, "Arduino Mega control  |  ten fret solenoids  |  six servo picks", 40, INK)
line(156, 3668, 1568, 3668, (0.66, 0.80, 0.82), 2)
txt(156, 3743, "A working software path and physical bench build are in place.", 38, INK)
txt(156, 3806, "Fine tuning and audible chord quality are the next bench tests.", 38, INK)

# Footer from the template palette, with a readable project URL.
rect(0, 4002, W, H, TEAL)
rect(0, 4002, W, 4012, GOLD)
txt(99, 4121, "AGAP  /  UIT PROJECT SHOW 2026", 46, WHITE, bold=True)
txt(99, 4194, "University of Information Technology, Yangon", 35, WHITE)
txt(99, 4264, "Zwe Nyi Nyar  |  github.com/sob3rnull/AGAP", 34, WHITE)

pdf = OUT / f"{stem}_24x60in.pdf"
doc.set_metadata({"title": "AGAP — UIT Project Show 2026", "author": "AGAP team",
                  "subject": "24 x 60 inch project poster"})
doc.save(str(pdf), garbage=4, deflate=True)
doc.close()

# A screen-friendly preview uses the same vector PDF, avoiding a second layout.
check = fitz.open(str(pdf))
pix = check[0].get_pixmap(matrix=fitz.Matrix(0.5, 0.5), alpha=False)
preview = OUT / f"{stem}_preview.png"
pix.save(str(preview))
check.close()
print(pdf)
print(preview)
