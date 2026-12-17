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
 const back=async target=>{await page.click('#back');await view(target)}
 const row=async(i,target)=>{await tap(70,40+36*i);await view(target)}
 await tap(150,250);await view('KEYPAD');await back('CHECK');await back('MENU')
 for(const [i,target] of [[1,'MULTI'],[2,'TUNE'],[3,'CHART'],[5,'SAVED']]){
   await row(i,target)
   if(i===3){await tap(220,175);await jog();await jog();await page.locator('canvas').screenshot({path:'dist/'+engine.name()+'-chart.png'})}
   await back('MENU')
 }
 await page.selectOption('#part','1')
 await row(4,'CABLE')
 await tap(76,461);await jog() // open connector in metres, near-zero reading
 const png=await page.evaluate(()=>lcd.toDataURL().split(',')[1])
 require('fs').writeFileSync('dist/'+engine.name()+'-cable.png',Buffer.from(png,'base64'))
 await page.selectOption('#part','5');await jog();await tap(130,462);await view('CABLE_TBL')
 await back('CABLE');await back('MENU')
 await row(7,'ADV');await row(2,'COAXT');await back('ADV');await back('MENU')
 await row(8,'SETTINGS');await tap(70,419);await view('ABOUT')
 await back('SETTINGS');await back('MENU')
 assert.equal(await page.evaluate(()=>visited.size),19)
 await row(0,'CHECK')
 await Promise.all([page.waitForEvent('domcontentloaded'),page.selectOption('#lang','en')]);await page.waitForFunction(()=>localStorage.language==='en'&&document.querySelector('#lang').value==='en'&&typeof m!=='undefined'&&!!m)
 await view('CHECK')
 assert.equal(await page.evaluate(()=>lang.value),'en')
 assert.deepEqual(errors,[])
 console.log(engine.name(),browser.version(),'19/19 views, calibration, theme, reboot, EN, no console errors')
 }finally{await browser.close()}
}
})().catch(e=>{console.error(e);process.exitCode=1})
