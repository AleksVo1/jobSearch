"""Rebuild the offline PDF fallback from unmodified Inter 4.001 static TTFs.

Run: python scripts/build-resume-pdf-fonts.py /path/to/Inter_400Regular.ttf /path/to/Inter_700Bold.ttf
Uses fonttools 4.61.1 at regeneration time only. License: public/account-fonts/OFL.txt.
"""
import base64
from copy import deepcopy
import hashlib
from io import BytesIO
import json
from pathlib import Path
import sys

from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont


ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "src/components/resume-builder/pdf-fallback.generated.json"
HASHES = {
    "Regular": "a414b48aa577ef2c62ebb135341ddeef33ee26a4f5dc9f787f93c1aab08ebb50",
    "Bold": "fbe825cbfc749317f57a1433d3905aa9d3f388732fd29b8e8a36f34845e3bc3e",
}


def make_font(path, weight):
    data = Path(path).read_bytes()
    if hashlib.sha256(data).hexdigest() != HASHES[weight]:
        raise ValueError(f"Expected Inter 4.001 {weight} (git-66647c0bb)")

    font = TTFont(BytesIO(data), recalcTimestamp=False)
    options = subset.Options()
    options.hinting = False
    options.layout_features = ["kern", "mark", "mkmk"]
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    builder = subset.Subsetter(options=options)
    # Make a whole mixed-language document in one face, including punctuation.
    # Switching faces mid-word causes React PDF to wrap on a font boundary.
    builder.populate(unicodes=[
        *range(0x0020, 0x0180), *range(0x0400, 0x0460), 0x0490, 0x0491,
        0x02BC, 0x0300, 0x0301, 0x0306, 0x0308, *range(0x2000, 0x2040),
        0x20AC, 0x20B4, 0x2116, 0x2122, 0x2192, 0x2212, 0x2264, 0x2265,
    ])
    builder.subset(font)

    # Some Cyrillic shapes reference Latin components. Fontkit can cache those
    # components without Unicode mappings and lose Latin text on later renders.
    # Flatten only this small subset once, never in a user's render request.
    glyphs = font.getGlyphSet()
    for key in font.getGlyphOrder():
        if font["glyf"][key].isComposite():
            outline = DecomposingRecordingPen(glyphs)
            glyphs[key].draw(outline)
            pen = TTGlyphPen(None)
            outline.replay(pen)
            font["glyf"][key] = pen.glyph()

    # Inter assigns both apostrophes to one glyph. PDF ToUnicode maps glyph
    # IDs, not source characters, so give U+02BC its own identical outline.
    glyph = font.getBestCmap()[0x02BC]
    font["glyf"]["uni02BC"] = deepcopy(font["glyf"][glyph])
    font["hmtx"]["uni02BC"] = font["hmtx"][glyph]
    for table in font["cmap"].tables:
        if table.isUnicode() and 0x02BC in table.cmap:
            table.cmap[0x02BC] = "uni02BC"
    name = "ResumeFallback"
    names = {1: name, 3: f"{name}-{weight}-4.001", 4: f"{name} {weight}", 6: f"{name}-{weight}"}
    for key, value in names.items():
        font["name"].setName(value, key, 3, 1, 0x409)
    font.flavor = "woff"
    stream = BytesIO()
    font.save(stream)
    return "data:font/woff;base64," + base64.b64encode(stream.getvalue()).decode("ascii")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    fonts = {weight.lower(): make_font(path, weight) for path, weight in zip(sys.argv[1:], HASHES)}
    DEST.write_text(json.dumps(fonts, indent=2) + "\n", encoding="utf-8")
