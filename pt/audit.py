# Host-only assertions, injected in temporary translation units.
import sys
from pathlib import Path
root=Path(sys.argv[1])/'vna_modules'
for file,checks in {
'dt_gfx.c': [('dt_prim_t *p = add(P_TEXT, c);', '''
  if(x<0 || x+w>320) fprintf(stderr,"edge %d %d %s\\n",x,w,s);
  for(const unsigned char *z=(const unsigned char*)s;*z;z++)
    if(*z<f->first||*z>f->last||!glyph(f,*z)->adv) fprintf(stderr,"glyph %d %s\\n",*z,s);
''')],
'dt_screens.c': [('bool main = (k == n - 1);','''
  if(dt_text_width(&dt_font_bodyb,m->keys[k])>w-6) fprintf(stderr,"key %d %s\\n",w,m->keys[k]);
'''),('dt_color_t vc = it->value_good','''
  if(x+dt_text_width(&dt_font_big,it->label)+4+dt_text_width(&dt_font_small,it->value)>r)
    fprintf(stderr,"list %s | %s\\n",it->label,it->value);
''')]}.items():
    src='#include <stdio.h>\n'+(root/file).read_text()
    for marker,check in checks:
        assert marker in src
        src=src.replace(marker,check+marker)
    Path('audit_'+file).write_text(src)
