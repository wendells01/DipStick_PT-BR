const {chromium,webkit}=require('playwright'), assert=require('node:assert')
;(async()=>{
for (let engine of [chromium,webkit]){
 const browser=await engine.launch({executablePath:process.env[engine.name().toUpperCase()]||undefined})
 try{
 const page=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 page.setDefaultTimeout(5000)
 await page.goto(process.env.URL||'http://127.0.0.1:8136')
 const view=async v=>{await page.waitForFunction(v=>document.querySelector('#info').textContent.startsWith(v+' '),v);console.log(engine.name(),v)}
 const jog=()=>page.locator('[data-k="2"]').click()
 const tap=async(x,y)=>{let r=await page.locator('canvas').boundingBox();await page.touchscreen.tap(r.x+x*r.width/320,r.y+y*r.height/480)}
 await view('MENU')
 await page.screenshot({path:'dist/'+engine.name()+'.png'})
 await tap(30,10);await view('HELP');await page.keyboard.press('Escape');await view('MENU')
 await page.keyboard.press('ArrowDown');assert.equal(await page.evaluate(()=>m._selection()),7)
 await page.keyboard.press('ArrowUp')
 await tap(80,328);await view('SETTINGS')
 await jog();const theme=await page.evaluate(()=>state(0)[0]);assert(theme)
 await page.locator('[data-k="2"]').click({delay:680});await view('MENU')
 await tap(80,256);await view('CAL_SETUP');await jog();await view('CAL_STEP')
 let warned=false
 for(let val of [1,1,2,3]){
 await page.selectOption('#part',String(val));await jog()
 if(val===1&&await page.evaluate(()=>m._warning())) warned=true
 }
 assert(warned);await view('CAL_DONE')
 await page.click('#reset');await view('MENU')
 assert.equal(await page.evaluate(()=>m._selection()),0)
 assert.equal(await page.evaluate(()=>state(0)[0]),theme)
 await page.setViewportSize({width:1100,height:850})
 await tap(80,40);await view('GROUPS')
 await jog();await view('BANDS')
 await jog();await view('CHECK')
 await page.selectOption('#part','5')
 await page.selectOption('#lang','en');await page.waitForFunction(()=>localStorage.language==='en'&&document.querySelector('script[src="en.js"]')&&typeof m!=='undefined'&&!!m)
 await view('CHECK')
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
