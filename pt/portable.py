"""Bundle both Emscripten modules without a fetch, for direct desktop use."""
import base64
from pathlib import Path
site=Path('dist/site')
s=(site/'index.html').read_text()
s="\n".join(line for line in s.splitlines() if not line.startswith('<div id="tools"'))
s=s.replace('<p><a href="galeria/">Galeria EN / PT</a></p>','')
s=s.replace("let script=document.createElement('script');script.src=lang.value+'.js'",'''
const script = document.createElement('script')
const bundles = {'''+','.join(lang+':"'+base64.b64encode((site/(lang+'.js')).read_bytes()).decode()+'"' for lang in ['pt','en'])+'''}
const binaries = {'''+','.join(lang+':"'+base64.b64encode((site/(lang+'.wasm')).read_bytes()).decode()+'"' for lang in ['pt','en'])+'''}
script.src='data:text/javascript;base64,'+bundles[lang.value]
''')
s=s.replace("await DipStick({locateFile:path=>path+(lite?'?lite=2':'?layout=2')})", 'await DipStick({wasmBinary:Uint8Array.from(atob(binaries[lang.value]),c=>c.charCodeAt(0))})')
Path('dist/DipStick-H4.html').write_text(s)
