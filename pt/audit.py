# Host-only assertions, injected in temporary translation units.
import sys
from pathlib import Path
root=Path(sys.argv[1])/'vna_modules'
for file,checks in {
'dt_gfx.c': [('void dt_text(int x',Path(__file__).with_name('overlap.h').read_text()),('dt_prim_t *p = add(P_TEXT, c);', '''
  ink_box a=ink(x,y,f,s);
  for(int i=0;i<n_prims;i++){
    dt_prim_t *q=&prims[i];
    if(q->type!=P_TEXT || q->y+q->h<=y || y+f->height<=q->y)continue;
    ink_box b=ink(q->x,q->y,q->u.t.f,q->u.t.s);
    int covered=0;
    for(int j=i+1;j<n_prims;j++){
      dt_prim_t *r=&prims[j];
      if(r->type==P_RECT && r->x<=b.l && r->y<=b.t && r->x+r->w>=b.r && r->y+r->h>=b.b) covered=1;
    }
    if(covered)continue;
    if(a.l<b.r && b.l<a.r && a.t<b.b && b.t<a.b)
      fprintf(stderr,"overlap %d,%d %s | %d,%d %s\\n",x,y,s,q->x,q->y,q->u.t.s);
  }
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
# Run additional display-only cases while the host's drawing memory is active.
p=Path('audit_dt_screens.c')
s=p.read_text()
mark='case DT_SCR_CABLE:    status_bar(m); build_cable(m); break;'
assert mark in s
p.write_text(s.replace(mark,'''case DT_SCR_CABLE: {
      static int checked;
      if(!checked && m->cab_coax && !m->coax_open && !m->vf_edit){
        const float lengths[]={0,.003,.99,3.047,9.999,10,30.48,99.99,100,304.8,500,999.9};
        dt_model_t test=*m;
        test.cab_busy=0;
        for(int flags=0;flags<4;flags++){
          test.cab_feet=flags&1;
          test.cab_flags=1|(flags&2);
          for(unsigned i=0;i<sizeof lengths/sizeof lengths[0];i++){
            dt_gfx_begin(T->bg);
            test.cab_len=lengths[i];
            build_cable(&test);
          }
        }
        checked=1;
        puts("48 cable layouts checked");
        dt_gfx_begin(T->bg);
      }
      status_bar(m); build_cable(m); break;
    }'''))
