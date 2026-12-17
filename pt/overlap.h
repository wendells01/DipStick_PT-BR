// Host only. Compare ink bounds after alignment, excluding line padding.
typedef struct {int l,t,r,b;} ink_box;
static ink_box ink(int x,int y,const dt_font_t *f,const char *s) {
  ink_box box={999,999,-999,-999};
  for(;*s;s++){
    const dt_glyph_t *g=glyph(f,(uint8_t)*s);
    if(!g)continue;
    int l=x+g->xo,t=y+g->yo;
    if(g->w && g->h){
      if(l<box.l)box.l=l;
      if(t<box.t)box.t=t;
      if(l+g->w>box.r)box.r=l+g->w;
      if(t+g->h>box.b)box.b=t+g->h;
    }
    x+=g->adv;
  }
  return box;
}
