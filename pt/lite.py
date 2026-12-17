"""Prepare Lite Smith without changing the H4 build or the upstream tag."""
import json,os,re,sys
from pathlib import Path
root=Path(sys.argv[1])
here=Path(__file__).resolve().parent
v=root/'vna_modules'
os.environ['ATK_DIR']=str(here/'fonts')
sys.path.insert(0,str(root/'tools'))
import dtfont as font
chars='áàâãéêíóôõúüç'
codes={c:133+i for i,c in enumerate(chars+chars.upper())}
font.EXTRA.update({i:(c,'atk') for c,i in codes.items()})
fonts=[]
for name,weight,size,charset,rle in font.FONTS:
    if name in ['dt_font_smallb','dt_font_big']:
        charset+=''.join(map(chr,codes.values()))
    fonts.append(font.render_font(name,weight,size,charset,rle))
font.emit(fonts,v/'dt_fonts.c',v/'dt_fonts.h')
cat=json.loads((here/'lite.json').read_text())
token=re.compile(r'//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"',re.S)
seen=set()
def convert(m):
    if not m[0].startswith('"'):return m[0]
    key=m[0][1:-1]
    seen.add(key)
    if key not in cat:return m[0]
    val=cat[key]
    fmt=r'%[-+ #0-9.*hlz]*[a-zA-Z%]'
    if re.findall(fmt,key)!=re.findall(fmt,val):raise ValueError((key,val))
    return '"'+''.join(('\\%03o'%codes[c]) if ord(c)>127 else c for c in val)+'"'
p=v/'dtl_ui.c'
s=token.sub(convert,p.read_text())
s=s.replace('l_cal_part[3] = {"ABRIR"', 'l_cal_part[3] = {"ABERTO"').replace('L.cx_step == 1 ? "ABRIR"', 'L.cx_step == 1 ? "ABERTO"')
s=s.replace('ch <= 0x7e && ch <= f->last','ch <= f->last')
p.write_text(s)
(root/'inventory.json').write_text(json.dumps(sorted(seen-cat.keys()),indent=2))
p=v/'dt_analyzer.c'
p.write_text(p.read_text().replace('"BAND"','"FAIXA"').replace('"Region ',r'"Regi\210o '))
p=root/'nanovna.h'
p.write_text(p.read_text().replace('"Lite 0.16-smith"','"Lite 0.16-smith PT2"'))
p=root/'ui.c'
p.write_text(p.read_text().replace('TOUCH %s *','TOQUE %s *').replace('UPPER LEFT','SUP. ESQ.').replace('LOWER RIGHT','INF. DIR.').replace('DFU: Device Firmware Update Mode','DFU: gravar novo firmware').replace('To exit DFU mode, please reset device yourself.','Reinicie para sair do modo DFU.'))
p=root/'tools/sim/dtl_sim.c'
p.write_text(token.sub(convert,p.read_text()).replace('"Lite 0.9"','"Lite 0.16-smith PT2"'))
