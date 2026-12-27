"""Redesenha o "5" de src/assets/pixelify-sans.woff2, a fonte dos textos pequenos: o original, todo arredondado,
parecia um S ou um 8. Este tem o topo reto e o canto marcado.
Rode: python tools/fix-five.py (precisa de fonttools e brotli)."""
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.TupleVariation import TupleVariation

PATH = "src/assets/pixelify-sans.woff2"


def outline(left, right, low, high, bottom, top):
    """Contorno do 5; os números são as bordas de dentro do traço."""
    out = (left - 161) // 2  # na versão grossa, o lado de fora também anda um pouco
    edge, inner = 525 + out, 433 + out
    return [
        (151, -12), (151, 78), (60, 78), (60, 179), (left, 179), (left, low), (right, low), (right, bottom),
        (60, bottom), (60, 631), (edge, 631), (edge, high), (left, high), (left, top), (inner, top),
        (inner, 280), (edge, 280), (edge, 78), (inner, 78), (inner, -12),
    ]


normal = outline(161, 423, 88, 530, 270, 371)
bold = outline(195, 402, 115, 502, 252, 386)

font = TTFont(PATH)
name = font.getBestCmap()[ord("5")]
pen = TTGlyphPen(None)
pen.moveTo(normal[0])
for point in normal[1:]:
    pen.lineTo(point)
pen.closePath()
font["glyf"][name] = pen.glyph()
font["glyf"][name].recalcBounds(font["glyf"])
# a versão grossa da fonte: quanto cada ponto anda, e os quatro pontos que guardam a largura da letra
move = [(b[0] - a[0], b[1] - a[1]) for a, b in zip(normal, bold)]
font["gvar"].variations[name] = [TupleVariation({"wght": (0, 1, 1)}, move + [(0, 0), (17, 0), (0, 0), (0, 0)])]
font.save(PATH)
