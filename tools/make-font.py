"""Gera src/assets/bate-bolas.woff2, a fonte com as letras inclinadas da logo.
Para mudar uma letra, edite GLYPHS e rode: python tools/make-font.py (precisa de fonttools e brotli)."""
import unicodedata

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

PX = 50  # cada pixel da letra, em unidades; a fonte tem 20 pixels de altura e a maiúscula, 14
GLYPHS = {
    "A": "011110 110011 110011 111111 110011 110011 110011",
    "B": "111110 110011 110011 111110 110011 110011 111110",
    "C": "011111 110000 110000 110000 110000 110000 011111",
    "D": "111110 110011 110011 110011 110011 110011 111110",
    "E": "111111 110000 110000 111100 110000 110000 111111",
    "F": "111111 110000 110000 111100 110000 110000 110000",
    "G": "011111 110000 110000 110111 110011 110011 011111",
    "H": "110011 110011 110011 111111 110011 110011 110011",
    "I": "11 11 11 11 11 11 11",
    "J": "000011 000011 000011 000011 110011 110011 011110",
    "K": "110011 110011 110110 111100 110110 110011 110011",
    "L": "110000 110000 110000 110000 110000 110000 111111",
    "M": "11000011 11100111 11111111 11011011 11000011 11000011 11000011",
    "N": "1100011 1110011 1111011 1101111 1100111 1100011 1100011",
    "O": "011110 110011 110011 110011 110011 110011 011110",
    "P": "111110 110011 110011 111110 110000 110000 110000",
    "Q": "011110 110011 110011 110011 110011 110110 011011",
    "R": "111110 110011 110011 111110 110110 110011 110011",
    "S": "011111 110000 110000 011110 000011 000011 111110",
    "T": "111111 001100 001100 001100 001100 001100 001100",
    "U": "110011 110011 110011 110011 110011 110011 011110",
    "V": "110011 110011 110011 110011 110011 011110 001100",
    "W": "11000011 11000011 11000011 11011011 11111111 11100111 11000011",
    "X": "110011 110011 011110 001100 011110 110011 110011",
    "Y": "110011 110011 110011 011110 001100 001100 001100",
    "Z": "111111 000011 000110 001100 011000 110000 111111",
    "0": "011110 110011 110011 110011 110011 110011 011110",
    "1": "001100 011100 001100 001100 001100 001100 011110",
    "2": "111110 000011 000011 011110 110000 110000 111111",
    "3": "111110 000011 000011 011110 000011 000011 111110",
    "4": "110011 110011 110011 111111 000011 000011 000011",
    "5": "111111 110000 110000 111110 000011 000011 111110",
    "6": "011110 110000 110000 111110 110011 110011 011110",
    "7": "111111 000011 000110 000110 001100 001100 001100",
    "8": "011110 110011 110011 011110 110011 110011 011110",
    "9": "011110 110011 110011 011111 000011 000011 011110",
    ".": "00 00 00 00 00 11 11",
    ",": "00 00 00 00 11 11 01",
    ":": "00 11 11 00 11 11 00",
    "!": "11 11 11 11 11 00 11",
    "?": "111110 000011 000011 001110 001100 000000 001100",
    "-": "0000 0000 0000 1111 0000 0000 0000",
    "_": "000000 000000 000000 000000 000000 000000 111111",
    "+": "000000 001100 001100 111111 001100 001100 000000",
    "/": "00011 00011 00110 00110 01100 11000 11000",
    "'": "11 11 00 00 00 00 00",
    "(": "011 110 110 110 110 110 011",
    ")": "110 011 011 011 011 011 110",
    "%": "110001 110011 000110 001100 011000 110011 100011",
    "&": "011100 110110 011100 011011 110110 110110 011011",
    "\u00b7": "00 00 00 11 11 00 00",
    " ": "000 000 000 000 000 000 000",
}
MARKS = {
    "\u0301": ["001100", "011000"],
    "\u0300": ["011000", "001100"],
    "\u0302": ["001100", "011110"],
    "\u0303": ["011010", "101100"],
    "\u0308": ["110011", "000000"],
}
CEDILLA = "\u0327"


def pixels(base, mark=None):
    rows = GLYPHS[base].split()
    cells = [(x, y) for y, r in enumerate(rows) for x, k in enumerate(r) if k == "1"]
    shift = (len(rows[0]) - 6) // 2
    if mark == CEDILLA:
        cells += [(3, 7), (2, 8), (3, 8)]
    elif mark:
        cells += [(x + shift, y - 3) for y, r in enumerate(MARKS[mark]) for x, k in enumerate(r) if k == "1"]
    out = set()
    for x, y in cells:
        for j in (0, 1):
            yy = y * 2 + j
            for i in (0, 1):
                # a inclinação da logo: 1 pixel a cada 3 linhas
                out.add((x * 2 + i + (14 - yy) // 3, yy))
    return out, (len(rows[0]) + 1) * 2


def draw(cells):
    """Um retângulo por trecho aceso de cada linha."""
    pen = TTGlyphPen(None)
    for y in sorted({c[1] for c in cells}):
        xs = sorted(x for x, yy in cells if yy == y)
        start = prev = xs[0]
        for x in xs[1:] + [None]:
            if x is None or x != prev + 1:
                left, right, top, bottom = start * PX, (prev + 1) * PX, (14 - y) * PX, (13 - y) * PX
                pen.moveTo((left, bottom))
                pen.lineTo((left, top))
                pen.lineTo((right, top))
                pen.lineTo((right, bottom))
                pen.closePath()
                start = x
            prev = x
    return pen.glyph()


chars = {ch: pixels(ch) for ch in GLYPHS}
for code in range(0xC0, 0xDE):
    d = unicodedata.normalize("NFD", chr(code))
    if len(d) == 2 and d[0] in GLYPHS and (d[1] in MARKS or d[1] == CEDILLA):
        chars[chr(code)] = pixels(d[0], d[1])

order, cmap, metrics = [".notdef"], {}, {".notdef": (700, 0)}
glyf = {".notdef": draw(pixels("O")[0])}
for ch, (cells, advance) in chars.items():
    name = f"uni{ord(ch):04X}"
    order.append(name)
    cmap[ord(ch)] = name
    if ch.lower() != ch:
        cmap[ord(ch.lower())] = name  # minúsculas usam o mesmo desenho
    glyf[name] = draw(cells) if cells else TTGlyphPen(None).glyph()
    metrics[name] = (advance * PX, min((x for x, _ in cells), default=0) * PX)
cmap[0xA0] = cmap[0x20]

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(order)
fb.setupCharacterMap(cmap)
fb.setupGlyf(glyf)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=1000, descent=-200)
fb.setupNameTable({"familyName": "Bate Bolas", "styleName": "Regular"})
fb.setupOS2(sTypoAscender=1000, sTypoDescender=-200, usWinAscent=1000, usWinDescent=200, sCapHeight=700)
fb.setupPost()
fb.font.flavor = "woff2"
fb.save("src/assets/bate-bolas.woff2")
