const {chromium,webkit}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url=(process.env.URL||'http://127.0.0.1:8136/')+'installer/'
async function test(engine,model){
 const lite=model==='H',pages=lite?64:128
 const browser=await engine.launch({executablePath:process.env[engine.name().toUpperCase()]||undefined})
 try{
  const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}})
  p.setDefaultTimeout(6000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  if(engine===chromium)await p.addInitScript(pages=>{
    const usb=new EventTarget()
    const alt={interfaceClass:254,interfaceSubclass:1,interfaceProtocol:2,alternateSetting:0,
      interfaceName:'@Internal Flash  /0x08000000/'+pages+'*002Kg'}
    const intf={interfaceNumber:0,alternate:alt,alternates:[alt]}
    const cfg={configurationValue:1,interfaces:[intf]}
    const flash=new Uint8Array(pages*2048).fill(0x42)
    flash.set([0,1,0,32,193,1,0,8])
    window.ops={uploads:0,pointers:0,unsafe:0}
    let pointer=0,state=2
    window.flash=flash
    window.writes=0
    const device={serialNumber:'TEST1234',vendorId:0x483,productId:0xdf11,configurations:[cfg],configuration:cfg,
      async open(){state=window.initialState??2;this.opened=true},async close(){this.opened=false},async claimInterface(){intf.claimed=true},
      async controlTransferIn(s,n){
        let data
        if(s.requestType==='standard')data=[9,2,27,0,1,1,0,128,50,9,4,0,0,0,254,1,2,1,9,33,11,0,0,0,window.transferHigh??8,26,1]
        else if(s.request===5)data=[state]
        else if(s.request===3){state=state===3?4:state===4?5:state;data=[state===10?window.statusCode??9:0,0,0,0,state,0]}
        else if(s.request===2){
          if(pointer!==0||![2,9].includes(state))throw Error('bad read state')
          state=9
          ops.uploads++
          data=flash.slice((s.value-2)*n,(s.value-1)*n)
          if(window.bad && ops.uploads%(pages*2)===0)data[0]^=1
        }else throw Error('unexpected request')
        return {status:'ok',data:new DataView(new Uint8Array(data).slice(0,n).buffer)}
      },
      async controlTransferOut(s,data){
        if(s.request===4&&state===10){state=2;return {status:'ok',bytesWritten:0}}
        if(s.request===6)state=2
        if(s.request===1){
          if(![2,5].includes(state))throw Error('bad write state')
          state=3
        }
        if(s.request===1 && s.value===0 && String(new Uint8Array(data))==='33,0,0,0,8'){ops.pointers++;pointer=0}
        else if(window.armed && s.request===1){
          if(s.value===0 && data.byteLength===5){
            const d=new DataView(data)
            const address=d.getUint32(1,true)-0x08000000
            if(address<0||address%2048||address>=(pages===64?92160:143360))throw Error('unsafe address')
            if(d.getUint8(0)===65){flash.fill(255,address,address+2048);pointer=-1}
            else if(d.getUint8(0)===33)pointer=address
            else if(d.getUint8(0)!==33)throw Error('bad opcode')
          }else if(s.value===2 && data.byteLength===2048){
            if(pointer<0)throw Error('missing set address')
            if(window.interrupt && --window.interrupt===0){
              window.interrupt=false
              flash[pointer]=0
              window.unplug()
              throw Error('USB disconnected')
            }
            flash.set(new Uint8Array(data),pointer)
            window.writes++
          }else throw Error('unexpected payload')
        }
        else if(s.request!==6){ops.unsafe++;throw Error('unexpected write')}
        return {status:'ok',bytesWritten:data?.byteLength||0}
      }}
    usb.requestDevice=async()=>device
    Object.defineProperty(navigator,'usb',{value:usb})
    window.unplug=()=>usb.dispatchEvent(Object.assign(new Event('disconnect'),{device}))
  },pages)
  await p.goto(url)
  assert.deepEqual(await p.locator('#model option').evaluateAll(opts=>opts.map(o=>o.value)),['','H4','H','other'])
  if(lite){
    await p.waitForFunction(()=>document.querySelector('#model').value==='H4')
    await p.selectOption('#model','H')
    await p.waitForURL('**/?model=H#identify')
  }
  const wait=t=>p.waitForFunction(t=>document.querySelector('#status').textContent.includes(t),t).catch(async err=>{console.error(await p.locator('#status').textContent(),errors);throw err})
  await wait('BIN e limite')
  const f=p.frameLocator('iframe')
  await f.locator('#info').filter({hasText:/^MENU/}).first().waitFor({state:'attached'})
  const lcd=f.locator('canvas')
  assert.equal(await lcd.getAttribute('width'),lite?'240':'320')
  if(lite){
    await p.locator('iframe').evaluate(el=>el.scrollIntoView({block:'center'}))
    const r=await lcd.boundingBox()
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height*244/320)
    await f.locator('#info').filter({hasText:/^CAL_SETUP/}).waitFor({state:'attached'})
    await f.locator('#back').click()
    await f.locator('#info').filter({hasText:/^MENU/}).waitFor({state:'attached'})
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.screenshot({path:'dist/installer-'+model+engine.name()+'.png',fullPage:true})
  if(engine===webkit){assert(await p.isDisabled('#connect'));assert.deepEqual(errors,[]);return}
  await p.selectOption('#model','other');assert(await p.isDisabled('#connect'))
  await p.selectOption('#model',model);await p.selectOption('#rev',lite?'F072':'4.3_MS')
  await p.check('#confirm')
  await p.evaluate(()=>{window.request=navigator.usb.requestDevice;navigator.usb.requestDevice=async()=>{throw new DOMException('Cancelled','NotFoundError')}})
  await p.click('#connect');await wait('Nenhum dispositivo selecionado')
  assert(await p.locator('#zadig').evaluate(el=>el.open))
  assert(await p.isDisabled('#read'))
  await p.click('#zadig summary')
  await p.evaluate(()=>navigator.usb.requestDevice=window.request)
  {
    for(const [transferHigh,initialState,statusCode] of [[4,2],[8,10,9],[8,9],[8,4],[8,10,11]]){
      await p.evaluate(([transferHigh,initialState,statusCode])=>Object.assign(window,{transferHigh,initialState,statusCode}),[transferHigh,initialState,statusCode])
      await p.click('#connect')
      await p.waitForFunction(()=>!document.querySelector('#read').disabled||!document.querySelector('#connect').disabled)
      if(await p.isEnabled('#read')){
        await p.click('#read')
        await p.waitForFunction(()=>!document.querySelector('#save').disabled||!document.querySelector('#connect').disabled)
      }
      const blocked=initialState===4||statusCode===11
      assert.equal(await p.isDisabled('#save'),blocked)
      await wait(statusCode===11?'errVENDOR':blocked?'ocupado':'idênticas')
      if(transferHigh===4){
        await p.evaluate(async()=>{
          const folder=await navigator.storage.getDirectory()
          window.showSaveFilePicker=()=>folder.getFileHandle('test.bin',{create:true})
        })
        await p.click('#saveAs');await wait('relido do disco')
        assert(await p.isDisabled('#install'))
        assert(await p.isDisabled('#risk'))
        await p.click('#saveAs');await wait('arquivo novo')
        assert(await p.isDisabled('#trial'))
      }
      if(await p.isEnabled('#disconnect'))await p.click('#disconnect')
    }
    assert.equal(await p.evaluate(()=>ops.unsafe+window.writes),0)
    await p.evaluate(()=>Object.assign(window,{initialState:2,statusCode:0,ops:{uploads:0,pointers:0,unsafe:0}}))
  }
  await p.click('#connect');await wait(pages+' páginas')
  await p.click('#read');await wait('idênticas')
  assert(await p.isDisabled('#trial'))
  const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
  const file=await dl.path()
  const wrong=fs.readFileSync(file);wrong[123]^=1
  await p.setInputFiles('#disk',{name:'alterado.bin',mimeType:'application/octet-stream',buffer:wrong})
  await wait('Backup diferente');assert(await p.isDisabled('#trial'))
  await p.setInputFiles('#disk',file);await wait('Arquivo local')
  await p.setInputFiles('#candidate','dist/en/H4.bin');await wait('Tamanho não autorizado')
  assert(await p.isDisabled('#trial'))
  await p.click('#check');await wait('BIN e limite');await p.click('#trial');await wait('Ensaio em RAM')
  const original=fs.readFileSync(file)
  const hash=require('node:crypto').createHash('sha256').update(original).digest('hex')
  await p.locator('details').filter({has:p.locator('#operation')}).locator('summary').click()
  await p.fill('#digest',hash)
  await p.setInputFiles('#before',file)
  const fw=fs.readFileSync(lite?'dist/lite/H.bin':'dist/pt/H4.bin')
  const after=Buffer.from(original)
  after.fill(255,0,Math.ceil(fw.length/2048)*2048)
  fw.copy(after)
  const upload=buffer=>p.setInputFiles('#after',{name:'after.bin',mimeType:'application/octet-stream',buffer})
  await upload(after);await p.click('#compare');await wait('Arquivos conferidos')
  after[lite?0x18000:0x23800]^=1
  await upload(after);await p.click('#compare');await wait('Falha na verificação')
  await p.selectOption('#operation','restore');await upload(original)
  await p.click('#compare');await wait('Arquivos conferidos')
  assert.deepEqual(await p.evaluate(()=>ops),{uploads:pages*2,pointers:2,unsafe:0})
  assert(await p.isDisabled('#install'))
  await p.check('#risk')
  p.once('dialog',d=>d.dismiss())
  await p.click('#install')
  assert.equal(await p.evaluate(()=>window.writes),0)
  await p.evaluate(()=>window.armed=true)
  await p.check('#risk')
  p.once('dialog',d=>d.accept('INSTALAR '+model))
  await p.click('#install');await wait('Instalação verificada')
  assert.equal(await p.evaluate(()=>window.writes),Math.ceil(fw.length/2048))
  assert(await p.evaluate(n=>window.flash.slice(n).every(v=>v===66),Math.ceil(fw.length/2048)*2048))
  await p.click('#disconnect');await p.click('#connect');await wait(pages+' páginas')
  await p.setInputFiles('#rollback',file);await p.check('#risk')
  p.once('dialog',d=>d.accept('RESTAURAR '+model))
  await p.click('#restore');await wait('Restauração verificada')
  assert.equal(await p.evaluate(()=>window.writes),2*Math.ceil(fw.length/2048))
  assert.equal(await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',window.flash)),x=>x.toString(16).padStart(2,'0')).join('')),hash)
  // Interrupt after a sector erase and verify recovery survives reconnection.
  await p.click('#read');await wait('idênticas')
  const [again]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
  await p.setInputFiles('#disk',await again.path());await wait('Arquivo local')
  await p.click('#trial');await wait('Ensaio em RAM')
  await p.check('#risk')
  await p.evaluate(()=>window.interrupt=3)
  p.once('dialog',d=>d.accept('INSTALAR '+model))
  await p.click('#install');await wait('USB interrompido')
  assert(await p.isDisabled('#install'))
  await p.click('#connect');await wait(pages+' páginas')
  await p.setInputFiles('#rollback',file);await p.check('#risk')
  p.once('dialog',d=>d.accept('RESTAURAR '+model))
  await p.evaluate(()=>window.interrupt=1)
  await p.click('#restore');await wait('USB interrompido')
  await p.click('#connect');await wait(pages+' páginas')
  await p.setInputFiles('#rollback',file);await p.check('#risk')
  p.once('dialog',d=>d.accept('RESTAURAR '+model))
  await p.click('#restore');await wait('Restauração verificada')
  assert.equal(await p.evaluate(async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',window.flash)),x=>x.toString(16).padStart(2,'0')).join('')),hash)
  await p.evaluate(()=>unplug());await wait('desconectado');assert(await p.isDisabled('#trial'))
  await p.evaluate(()=>window.bad=true);await p.click('#connect');await wait(pages+' páginas')
  await p.click('#read');await wait('divergentes');assert(await p.isDisabled('#save'))
  assert(await p.getByText('Instalar no '+model).isDisabled())
  assert(await p.getByText('Restaurar no '+model).isDisabled())
  assert.deepEqual(errors,[])
  console.log(await p.evaluate(()=>ops))
 }finally{await browser.close()}
}
;(async()=>{for(const engine of [chromium,webkit]){for(const model of ['H4','H'])await test(engine,model);console.log(engine.name(),'OK')}})().catch(e=>{console.error(e);process.exitCode=1})
