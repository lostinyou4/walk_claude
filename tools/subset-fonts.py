"""Build the site's two self-hosted fonts, cut down to the characters the page actually uses.

    pip install fonttools brotli
    python tools/subset-fonts.py

Run it again whenever new text goes into index.html, js/ or css/ — a character missing from the subset falls back
to the next font in the stack (system Korean font), which shows. Text a visitor types into the sign-up form is
covered separately: main.js loads the full Pretendard from the CDN the first time a form field gets focus.

The full source fonts are downloaded once into tools/.font-src/ (not committed); the subsets go to fonts/ with
their licences.

Licence note: both fonts are SIL Open Font License 1.1. Pretendard's licence reserves the names Pretendard, Source,
Inter and M PLUS 1, and a subset counts as a modified version, so its subset is renamed "NOMAD Sans" (the
copyright and licence records in the font stay as they are). Outfit reserves no name and keeps its own.
"""
import io
import sys
import urllib.request
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / '.font-src'
OUT = ROOT / 'fonts'
WEIGHTS = (400, 700)     # the page uses 400–700 only; everything outside is dropped from the variable fonts

FONTS = [
    # (source url, cached name, output woff2, licence url, licence file, new family name or None)
    ('https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/public/variable/PretendardVariable.ttf',
     'PretendardVariable.ttf', 'nomad-sans.woff2',
     'https://raw.githubusercontent.com/orioncactus/pretendard/main/LICENSE', 'LICENSE-NOMAD-Sans.txt', 'NOMAD Sans'),
    ('https://raw.githubusercontent.com/google/fonts/main/ofl/outfit/Outfit%5Bwght%5D.ttf',
     'Outfit-wght.ttf', 'outfit.woff2',
     'https://raw.githubusercontent.com/google/fonts/main/ofl/outfit/OFL.txt', 'LICENSE-Outfit.txt', None),
]
RESERVED = ('Pretendard', 'Source', 'Inter', 'M PLUS 1')
KEEP_IDS = {0, 7, 8, 9, 10, 11, 12, 13, 14}   # copyright, trademark, maker, designer, description, URLs, licence


def rename(font, family):
    """Give a modified font a family name of its own, leaving its copyright and licence records alone."""
    ps = family.replace(' ', '')
    for rec in font['name'].names:
        if rec.nameID in KEEP_IDS:
            continue
        s = rec.toUnicode()
        new = ps if ' ' not in s else family     # PostScript-style names ("PretendardVariable-Bold") have no spaces
        for old in ('Pretendard Variable', 'PretendardVariable', 'Pretendard'):
            s = s.replace(old, new)
        rec.string = s
    left = [r.toUnicode() for r in font['name'].names if r.nameID not in KEEP_IDS
            and any(n in r.toUnicode() for n in RESERVED)]
    if left:
        raise SystemExit(f'reserved name still in the font: {left}')


def fetch(url, dest):
    if not dest.exists():
        print('download', url)
        with urllib.request.urlopen(url) as r:
            dest.write_bytes(r.read())
    return dest


def page_text():
    """Every character in the page's own files, plus all of printable ASCII."""
    files = [ROOT / 'index.html', *sorted((ROOT / 'js').glob('*.js')), *sorted((ROOT / 'css').glob('*.css')),
             ROOT / 'assets' / 'manifest.js']
    chars = {chr(c) for c in range(0x20, 0x7F)} | {' '}
    for f in files:
        chars |= {c for c in f.read_text(encoding='utf-8') if ord(c) >= 0xA0}
    return ''.join(sorted(chars))


def build(src, out, text, family):
    font = TTFont(io.BytesIO(src.read_bytes()))
    if 'fvar' in font:
        axis = next(a for a in font['fvar'].axes if a.axisTag == 'wght')
        lo, hi = max(WEIGHTS[0], axis.minValue), min(WEIGHTS[1], axis.maxValue)
        font = instancer.instantiateVariableFont(font, {'wght': (lo, hi)})
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.hinting = False                  # screens do fine without TrueType hints, and they are bulky
    opts.desubroutinize = True
    opts.name_IDs = ['*']
    opts.notdef_outline = True
    sub = subset.Subsetter(opts)
    sub.populate(text=text)
    sub.subset(font)
    if family:
        rename(font, family)
    font.flavor = 'woff2'
    font.save(out)
    cmap = font.getBestCmap()
    missing = sorted({c for c in text if ord(c) >= 0xAC00 and ord(c) <= 0xD7A3 and ord(c) not in cmap})
    return out.stat().st_size, len(cmap), missing


def main():
    SRC.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    text = page_text()
    hangul = sum(1 for c in text if '가' <= c <= '힣')
    print(f'{len(text)} characters in the page, {hangul} of them Hangul syllables')
    for url, cached, out, lic_url, lic, family in FONTS:
        src = fetch(url, SRC / cached)
        fetch(lic_url, OUT / lic)
        size, glyphs, missing = build(src, OUT / out, text, family)
        print(f'{out}: {size / 1024:.1f} KB, {glyphs} characters' + (f', missing Hangul: {"".join(missing)}' if missing and family else ''))


if __name__ == '__main__':
    sys.exit(main())
