#include <emscripten.h>
#ifdef DT_LITE_SMITH
#include "dtl_sim.c"
static const char *view_name[]={"MENU","CHECK","BANDS","TUNE","CHART","CABLE","COAX","CAL_SETUP","CAL_STEP","CAL_DONE","ABOUT","HF","SMITH","KEYPAD","SETTINGS"};
#define U L
#define web_mv sim_vbat
#define weak_all weak_uhf
#define DT_CFG_FLAGS L_CFG_FLAGS
#define DT_FLAG_ROT_ALT L_FLAG_ROT_ALT
#else
#include "dt_sim.c"
#endif
#define API EMSCRIPTEN_KEEPALIVE
API void *pixels(void) { return fb; }
API const char *screen_name(void) { return view_name[U.view]; }
API int selection(void) { return U.sel; }
API int warning(void) { return U.cal_warn; }
API void *storage(int i) {
  switch(i) {case 0:return &config; case 1:return slots; case 2:return slot_used; default:return fake_flash;}
}
API int bytes(int i) {
  const int sizes[]={sizeof config,sizeof slots,sizeof slot_used,sizeof fake_flash};
  return sizes[i];
}
API void start(void) { dt_ui_start(); loop_once(); }
API void environment(int part,double mhz,double ohms,double len,double vf,double loss,int battery,int fault) {
  attached=(part==7 || part==8 || part==9)?PART_CABLE:part;
  cab_end=(part==7 || part==9)?-1:1;
  cab_z0=(part==8 || part==9)?75:50;
  res[0].fr=mhz*1e6; res[0].rr=ohms;
  cab_len=len; cab_vf=vf; cab_k=loss;
  web_mv=battery; sim_flash_bad=fault==1; glitch=fault==2; weak_all=fault==3;
  U.dirty=true;
}
API void input(int kind,int x,int y,int ms) {
  if(kind==0) loop_once();
  if(kind==1) {
    web_hold=ms/10;
    if(DT_CFG_FLAGS & DT_FLAG_ROT_ALT) tap(LCD_HEIGHT-1-x,LCD_WIDTH-1-y);
    else tap(x,y);
  }
  if(kind==2) { if(ms>=600) long_push(); else push(); }
  if(kind==3 || kind==4) jog_hold(kind==3?-1:1,ms);
}
