"""Prepare an isolated source tree. Catalog keys retain C escapes."""
import json, re, sys, os
from pathlib import Path
root = Path(sys.argv[1]).resolve()
here = Path(__file__).resolve().parent
os.environ['ATK_DIR'] = str(here/'fonts')
sys.path.insert(0,str(root/'tools'))
import dtfont as font

chars = 'áàâãéêíóôõúüç'
codes = {c:133+i for i,c in enumerate(chars+chars.upper())}
catalog = json.loads((here/'pt.json').read_text())
seen = set()
token = re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"',re.S)
def replace(m):
    s = m[0]
    if s[0] != '"': return s
    k = s[1:-1]
    seen.add(k)
    if k not in catalog: return s
    t = catalog[k]
    for pattern in [r'%[-+ #0-9.*hlz]*[a-zA-Z%]',r'\\(?:x[\da-fA-F]{2}|.)']:
        if re.findall(pattern,k)!=re.findall(pattern,t): raise ValueError((k,t))
    return '"' + ''.join(('\\%03o'%codes[c]) if ord(c)>127 else c for c in t) + '"'
v = root/'vna_modules'
for p in [v/('dt_'+n+'.c') for n in ['ui','screens','analyzer']]+list(v.glob('dt_*.h')):
    text=token.sub(replace,p.read_text())
    if p.name=='dt_screens.c':
        text=text.replace('"ABRIR"','"ABERTO"')
    p.write_text(text)
p=root/'ui.c'
p.write_text(''.join(token.sub(replace,line) if 'DFU: Device' in line or 'To exit DFU' in line or 'TOUCH %s *' in line or 'getTouchPoint(x' in line else line for line in p.read_text().splitlines(True)))
(root/'inventory.json').write_text(json.dumps(dict(missing=sorted(seen-catalog.keys()),obsolete=sorted(catalog.keys()-seen)),ensure_ascii=False,indent=2))
p = root/'tools/sim/dt_sim.c'
catalog.update(json.loads((here/'expected.json').read_text()))
p.write_text(''.join(line if 'static const char *view_name' in line else token.sub(replace,line) for line in p.read_text().splitlines(True)))
# Compact the original coverage masks to four alpha levels. Huge digits keep RLE.
font.EXTRA.update({i:(c,'atk') for c,i in codes.items()})
fonts=[]
for name,weight,size,charset,rle in font.FONTS:
    if name not in ['dt_font_huge','dt_font_star16','dt_font_star24','dt_font_smallb']:
        charset += ''.join(map(chr,codes.values()))
    f=font.render_font(name,weight,size,charset,name=='dt_font_huge')
    if not f['rle']:
        data=bytearray()
        for j,(off,w,h,*rest) in enumerate(f['glyphs']):
            f['glyphs'][j]=(len(data),w,h,*rest)
            for i in range(0,w*h,4):
                a=f['data'][off+i//2]
                b=f['data'][off+i//2+1] if i+2<w*h else 0
                data.append((a&192)|((a&12)<<2)|((b&192)>>4)|((b&12)>>2))
        f['data']=data
    fonts.append(f)
font.emit(fonts,v/'dt_fonts.c',v/'dt_fonts.h')
p=v/'dt_gfx.c'
old='(i & 1) ? (d[i >> 1] & 15) : (d[i >> 1] >> 4)'
assert old in p.read_text()
p.write_text(p.read_text().replace(old,'((d[i >> 2] >> (6 - 2 * (i & 3))) & 3) * 5'))
# Off-scale edge markers can put the band name outside the LCD (LoRa 915).
p=v/'dt_screens.c'
s=p.read_text()
for expr in ['graph_x(m, m->band_lo) + 4','bx0 + 4']:
    old='if (m->band) dt_text('+expr+','
    assert old in s
    s=s.replace(old,'if (m->band) dt_text(band_x('+expr+', m->band),')
pos=s.index('static int graph_x(')
s=s[:pos]+'''static int band_x(int x, const char *name) {
  int right = DT_W - 76 - dt_text_width(&dt_font_small, name);
  if (x < 40) x = 40;
  return x > right ? right : x;
}
'''+s[pos:]
p.write_text(s)
# Keep the status on the header line. Reserve space for the other unit
# before choosing the readout font, including rounding across a decade.
s=p.read_text()
start=s.index('    int w = dt_text_width(&dt_font_huge, b1);',s.index('static void build_cable('))
end=s.index('  } else\n    dt_text(18, y + 40',start)
card=s[start:end]
status=card[card.index('    dt_text(DT_W - 14, y + 26'):].replace('y + 26','y + 3')
s=s[:start]+'''    const char *unit = m->cab_feet ? "ft" : "m";
    fmt_len(b2, m->cab_len, !m->cab_feet);
    const dt_font_t *num = &dt_font_huge;
    int room = DT_W - 42 - dt_text_width(&dt_font_big, unit) - dt_text_width(&dt_font_body, b2);
    if (dt_text_width(num, b1) > room) num = &dt_font_title;
    int w = dt_text_width(num, b1);
    dt_text(14, y + (num == &dt_font_huge ? 22 : 52), num, T->strong, DT_LEFT, dt_strdup(b1));
    dt_text(14 + w + 6, y + 62, &dt_font_big, T->text, DT_LEFT, unit);
    dt_text(DT_W - 14, y + 66, &dt_font_body, T->muted, DT_RIGHT, dt_strdup(b2));
'''+status+s[end:]
s=s.replace('if (g != 2) dt_hline(DT_CHART_PX','if (g == 2) continue;\n    dt_hline(DT_CHART_PX')
p.write_text(s)
