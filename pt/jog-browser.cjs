const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{for(const engine of [chromium,webkit]){
  const browser=await engine.launch({executablePath:process.env[engine.name().toUpperCase()]})
  try{
    const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto((process.env.URL||'http://127.0.0.1:8136/')+'?model=H')
    const view=v=>p.waitForFunction(v=>document.querySelector('#info').textContent.startsWith(v+' '),v,{timeout:6000})
    const jog=(k=2,delay=0)=>p.locator('[data-k="'+k+'"]').click({delay})
    const tap=async y=>{const r=await p.locator('canvas').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+y*r.height/320)}
    await view('MENU');await tap(244);await view('CAL_SETUP');await jog(4);await jog();await view('CAL_STEP')
    for(const id of ['1','2','3']){await p.selectOption('#part',id);await jog()}
    await view('CAL_DONE');await jog();await view('BANDS')
    for(let i=0;i<6;i++)await jog(4)
    await p.selectOption('#part','0')
    await p.fill('#f0','145.977');await p.locator('#f0').blur()
    await jog();await view('CHECK')
    const capture=async name=>{
      await p.waitForTimeout(400)
      await p.locator('canvas').screenshot({path:'dist/jog-'+engine.name()+'-'+name+'.png'})
      return p.evaluate(()=>{
        const ctx=document.querySelector('canvas').getContext('2d')
        const area=(x,y,w,h)=>Array.from(ctx.getImageData(x,y,w,h).data)
        return {title:area(155,0,43,18),target:area(130,116,108,14),curve:area(20,188,212,80)}
      })
    }
    const a=await capture('before')
    await jog(4,850)
    const b=await capture('after')
    assert.deepEqual(a.title,b.title)
    assert.notDeepEqual(a.target,b.target)
    assert.notDeepEqual(a.curve,b.curve)
    assert.deepEqual(errors,[])
    console.log(engine.name(),'same band, target and graph moved')
  }finally{await browser.close()}
}})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
