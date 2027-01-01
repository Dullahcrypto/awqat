"""Every Arabic letter the app shows is in its font, and is drawn as one piece with its dots.
   python3 tests/arabic.py [folder with quran.json and ara-*.json]"""
import glob, io, json, re, sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont

def font(p):
    t = TTFont(p); t.flavor = None; b = io.BytesIO(); t.save(b)
    return hb.Font(hb.Face(b.getvalue())), set(t.getBestCmap())

AR = re.compile(r'[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]+')
def check(path, texts, label):
    f, cmap = font(path); miss, split, words = {}, {}, {w for t in texts for w in AR.findall(t)}
    for w in words:
        for c in w:
            if ord(c) not in cmap: miss[c] = miss.get(c, 0) + 1
        b = hb.Buffer(); b.add_str(w); b.guess_segment_properties(); hb.shape(f, b)
        if len(b.glyph_infos) > len(w): split[w] = len(b.glyph_infos) - len(w)
    print(f'{label}: {len(words)} different words, missing {[(hex(ord(c)), n) for c, n in miss.items()]}, drawn in extra pieces {len(split)} {list(split)[:5]}')
    return miss, split

if __name__ == '__main__':
    app = [open(p, encoding='utf8').read() for p in ['data/content.js', 'js/pages.js', 'js/prayer.js']]
    bad = [check('fonts/Amiri.woff2', app, 'Duas, names and headings')]
    if len(sys.argv) > 1:
        d = sys.argv[1]
        for p in sorted(glob.glob(d + '/ara-*.json')):
            bad.append(check('fonts/Amiri.woff2', [h['text'] for h in json.load(open(p))['hadiths']], p.split('/')[-1]))
        q = json.load(open(d + '/quran.json'))['data']['surahs']; assert len(q) == 114
        bad.append(check('fonts/AmiriQuran.woff2', [a['text'] for s in q for a in s['ayahs']], "Qur'an"))
    sys.exit(any(m for m, _ in bad))
