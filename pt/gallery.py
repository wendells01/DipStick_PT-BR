from pathlib import Path
from PIL import Image
import re
import sys
lite='lite' in sys.argv
out=Path('dist/site/galeria-lite' if lite else 'dist/site/galeria')
roots={'en':Path('dist/lite/en'),'pt':Path('dist/out_lite')} if lite else {k:Path('dist')/k/'out' for k in ('en','pt')}
w,h=(240,320) if lite else (320,480)
out.mkdir(exist_ok=True)
files=sorted(roots['en'].glob('*.ppm'))
assert len(files)==(52 if lite else 72)
html=['''<!doctype html><html lang=pt-BR><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>DipStick H4 · EN / PT-BR</title>
<style>body{max-width:680px;background:#111a22;color:#deecf2;margin:auto;font:16px system-ui;padding:10px}img{width:49%;height:auto}a{color:#78e6c9}h2{font-size:17px}select{max-width:95%;padding:10px}</style>
<a href="../">← Simulador</a><h1>DT-1.17 · H4</h1>Inglês à esquerda, português à direita. Capturas do simulador C.<p><select onchange="location.hash=this.value">''']
html+=['<option>'+p.stem+'</option>' for p in files]+['</select>']
for p in files:
    html.append(f'<h2 id="{p.stem}">{p.stem} · <a href="#">↑</a></h2>')
    for lang in ['en','pt']:
        name=f'{lang}-{p.stem}.png'
        im=Image.open(roots[lang]/p.name)
        assert im.size==(w,h)
        im.save(out/name)
        html.append(f'<a href="{name}"><img loading="lazy" width="{w}" height="{h}" alt="{lang} {p.stem}" src="{name}"></a> ')
if lite:
    html[0]=html[0].replace('DipStick H4','DipStick H').replace('DT-1.17 · H4','Lite Smith · H').replace('href="../"','href="../?model=H"')
(out/'index.html').write_text(''.join(html))
if lite: sys.exit(0)
def numbers(lang):
    lines=Path(f'dist/{lang}/tests.log').read_bytes().splitlines()
    return [re.findall(rb'[0-9]+(?:\.[0-9]+)?',s) for s in lines if s.startswith((b'     length ',b'     loss ',b'     table: 160m',b'     SWR at'))]
a,b=numbers('en'),numbers('pt')
assert len(a)>=4 and a==b,(a,b)
Path('dist/numeric.txt').write_text('EN = PT (comprimento, perdas, tabela e ROE)\n'+repr(a))
