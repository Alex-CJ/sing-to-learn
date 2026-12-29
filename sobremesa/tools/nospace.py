"""Prints the one-character font that app.css carries as "Nospace": a font with one character, a space of no width. The Mandarin course is written with a space
between words, so that they can be tapped, and this keeps the spaces out of sight.   pip install fonttools brotli"""
from base64 import b64encode
from io import BytesIO
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(['.notdef', 'space']); fb.setupCharacterMap({32: 'space'})
box = TTGlyphPen(None); box.moveTo((50, 0)); box.lineTo((50, 700)); box.lineTo((450, 700)); box.lineTo((450, 0)); box.closePath()
fb.setupGlyf({'.notdef': box.glyph(), 'space': TTGlyphPen(None).glyph()}); fb.setupHorizontalMetrics({'.notdef': (500, 50), 'space': (0, 0)})
fb.setupHorizontalHeader(ascent=800, descent=-200); fb.setupNameTable(dict(familyName='Nospace', styleName='Regular')); fb.setupOS2(sTypoAscender=800, usWinAscent=800, usWinDescent=200); fb.setupPost()
out = BytesIO(); fb.font.flavor = 'woff2'; fb.save(out); print(b64encode(out.getvalue()).decode())
