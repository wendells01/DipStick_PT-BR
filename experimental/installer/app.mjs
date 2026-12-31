import {transaction} from './transaction.mjs?v=201'
import {rehearse} from './rehearsal.mjs?v=201'
import {MODEL,LITE,LENGTH,SIZE,SHA,hash,checkFirmware,checkBackup,doubleRead,verify,requireOK} from './safety.mjs?v=201'
import {openReader} from './reader.mjs?v=201'
const $=id=>document.getElementById(id)
document.body.dataset.model=MODEL
$('model').value=MODEL
$('rev').value=''
$('confirm').checked=false
$('preview').src='../?embed=1&model='+MODEL
$('expand').href='../?model='+MODEL
$('unit').textContent='NanoVNA-'+MODEL
$('pick'+MODEL).setAttribute('aria-current','true')
$('candidate').accept=LITE?'.bin':'.dfu'
if(LITE){
  $('gate').textContent='Exige Lite 0.16 Smith PT2 reconhecido no backup ou série F072 verificada. O mapa de 128 KiB sozinho não identifica o modelo.'

  $('rev').replaceChildren(new Option('Não identificado',''),new Option('STM32F072 · 128 KiB confirmados','F072'),new Option('Outro / capacidade incerta','other'))
  $('board').textContent='Confirme o H de 2,8″ com STM32F072 e 128 KiB. Remova o cartão SD. Se houver dúvida sobre o chip ou a capacidade, pare.'
  $('image').textContent='NanoVNA-H · Lite 0.18 Smith PT-BR rev. 1 · experimental · 89.760 bytes. Aplicação de 0x08000000 até antes de 0x08018000. Os últimos 32 KiB ficam reservados.'
  $('capacity').textContent='128 KiB'
  $('recovery').innerHTML=$('recovery').innerHTML.replaceAll('H4','H').replaceAll('256 KiB','128 KiB').replaceAll('262144','131072').replaceAll('h4-','h-').replace('DT-2.01/README.md','lite-0.18/INSTALL-Lite.md').replace('DT-2.01','Lite')
  $('install').textContent='Instalar no H'
  $('restore').textContent='Restaurar no H'
}
for(const link of document.querySelectorAll('.pick'))link.onclick=e=>{
  if(busy||usb){e.preventDefault();report('Termine a operação e desconecte o USB antes de trocar de modelo.');$('status').scrollIntoView()}
}
window.addEventListener('pagehide',()=>reset())
const supported=!!(isSecureContext && navigator.usb && crypto.subtle)
let usb,read,copy,digest,firmware,busy=false,saved=false,confirmed=false,session=0
let rehearsed=false,writing=false
function invalidate(){
  rehearsed=false
  $('risk').checked=false
}
function report(text){
  $('step').textContent=text
  $('status').textContent=text
  $('log').textContent+=new Date().toLocaleTimeString('pt-BR')+'  '+text+'\n'
  $('log').scrollTop=$('log').scrollHeight
}
function update(){
  const allowed=$('model').value===MODEL && (LITE?['F072']:['4.2','4.3_MS','4.4_ZK']).includes($('rev').value)&&$('confirm').checked
  for(const id of ['model','rev','confirm'])$(id).disabled=!!usb||busy
  $('connect').disabled=!allowed||!supported||!!usb||busy
  $('disconnect').disabled=!usb||writing
  const ready=!!(allowed&&usb&&read?.writable&&firmware&&!busy)
  $('rollback').disabled=!ready
  const rollback=$('rollback').files.length>0
  $('risk').disabled=!ready||!(rollback||(read.identified&&rehearsed))
  $('install').disabled=!ready||!read.identified||rollback||!confirmed||!rehearsed||!$('risk').checked
  $('restore').disabled=!ready||!rollback||!$('risk').checked
  $('read').disabled=!read||busy
  $('save').disabled=$('saveAs').disabled=!copy||busy
  $('disk').disabled=!saved||busy
  $('trial').disabled=!confirmed||!firmware||busy
  $('candidate').disabled=$('check').disabled=busy||!crypto.subtle
}
function reset(){
  invalidate()
  $('rollback').value=''
  session++
  const old=usb
  usb=read=copy=digest=null
  confirmed=saved=false
  $('disk').value=$('backup').textContent=''
  $('progress').value=0
  if(old?.opened)old.close().catch(()=>{})
  update()
}
function disconnect(){
  reset()
  report(writing?'USB interrompido. Não inicie a aplicação. Reconecte em DFU para restaurar o backup.':'USB desconectado. Sessão invalidada. Conecte e refaça as duas leituras.')
}
async function run(operation,device=false){
  if(busy)return
  busy=true
  update()
  const token=session
  const valid=()=>requireOK(token===session,'Sessão encerrada.')
  try{await operation(valid)}catch(e){
    if(token===session){
      if(device)reset()
      report('Operação interrompida. '+(e.message||String(e))+(writing?' Se a gravação começou, permaneça em DFU e restaure o backup.':''))
    }
  }finally{busy=false;update()}
}
async function timeout(promise){
  let timer
  try{return await Promise.race([promise,new Promise((_,reject)=>{
    timer=setTimeout(()=>reject(Error('Tempo de comunicação esgotado.')),90000)
  })])}finally{clearTimeout(timer)}
}
function download(data,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
  a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('compat').textContent=supported?'WebUSB disponível. Confirme a placa antes de conectar.':
  'Para USB, use Chrome ou Edge no computador via HTTPS ou localhost. No iPhone, use o simulador.'
for(const id of ['model','rev','confirm'])$(id).onchange=()=>{
  if(id==='model' && ['H','H4'].includes($('model').value) && $('model').value!==MODEL){
    location.assign('?model='+$('model').value+'#identify')
    return
  }
  if(id!=='confirm')$('confirm').checked=false
  if($('model').value==='other'||$('rev').value==='other')report('Modelo ou revisão sem suporte. Conexão bloqueada.')
  update()
}
navigator.usb?.addEventListener('disconnect',e=>{if(usb===e.device)disconnect()})
$('disconnect').onclick=disconnect
$('connect').onclick=()=>run(async valid=>{
  report('Conexão '+MODEL+' · '+$('rev').value+' · selecione STM32 BOOTLOADER em DFU.')
  let selected
  try{
    selected=await navigator.usb.requestDevice({filters:[{vendorId:0x0483,productId:0xdf11}]})
  }catch(error){
    if(error.name!=='NotFoundError')throw error
    valid()
    $('zadig').open=true
    $('zadig').scrollIntoView({block:'start'})
    throw Error('Nenhum dispositivo selecionado. Se a lista estava vazia, confira o modo DFU, o cabo e o driver.')
  }
  valid();usb=selected;update()
  report('STM32 selecionado. Conferindo a interface e o mapa…')
  const reader=await timeout(openReader(usb,(pass,n)=>{
    valid();if(!writing)$('progress').value=100*((pass-1)*SIZE+n)/(2*SIZE)
  },text=>{valid();report(text)}))
  valid();read=reader
  report(MODEL+' '+$('rev').value+' informado. DFU 0483:df11 • flash interna de '+SIZE/2048+' páginas de 2 KiB.'+(reader.writable?(reader.identified?'':' Modelo ambíguo. Leia o backup para identificar a versão Lite.'):' Somente leitura. Gravação exige série USB, transferência de 2 KiB e suporte a download.'))
},true)
$('read').onclick=()=>run(async valid=>{
  invalidate();saved=confirmed=false;copy=digest=null
  $('disk').value=$('backup').textContent=''
  const data=await timeout(doubleRead(async pass=>{
    valid();report('Leitura '+pass+' de 2…')
    return read(pass)
  }))
  const sum=await hash(data)
  await checkBackup(data,sum)
  valid()
  if(LITE&&!read.registered){
    const legacy=await import('./legacy-lite-pt2.mjs?v=201')
    const known=await hash(data.subarray(0,90500))===legacy.sha
    valid()
    read.identified=known
  }
  copy=data;digest=sum
  $('backup').textContent='SHA-256 • '+sum
  report('Duas leituras idênticas. Salve e verifique o backup.'+(read.identified?'':' Modelo ambíguo. Instalação bloqueada.'))
},true)
$('save').onclick=()=>{
  download(copy,MODEL+'-'+$('rev').value+'-'+digest+'.bin')
  saved=true;update()
  report('Download solicitado. Verifique a pasta Downloads e reabra o BIN salvo abaixo.')

}
$('saveAs').hidden=typeof window.showSaveFilePicker!=='function'
$('saveAs').onclick=()=>run(async valid=>{
  invalidate();confirmed=saved=false
  const handle=await window.showSaveFilePicker({
    suggestedName:MODEL+'-'+$('rev').value+'-'+digest+'.bin',
    types:[{description:'Backup NanoVNA',accept:{'application/octet-stream':['.bin']}}]
  })
  valid()
  requireOK((await handle.getFile()).size===0,'Escolha um arquivo novo para preservar cópias anteriores.')
  valid()
  const bytes=copy
  const output=await handle.createWritable()
  try{valid();await output.write(bytes);valid();await output.close()}
  catch(e){await output.abort().catch(()=>{});throw e}
  valid()
  const local=await handle.getFile()
  requireOK(local.size===SIZE,'Arquivo salvo incompleto.')
  await checkBackup(new Uint8Array(await local.arrayBuffer()),digest)
  valid();saved=confirmed=true
  $('disk').value=''
  report('Backup salvo e relido do disco. SHA-256 confirmado. Guarde outra cópia.')
})
$('disk').onchange=()=>run(async valid=>{
  invalidate();confirmed=false
  const f=$('disk').files[0]
  requireOK(f?.size===SIZE,'Backup deve ter '+SIZE+' bytes.')
  await checkBackup(new Uint8Array(await f.arrayBuffer()),digest)
  valid();confirmed=true
  report('Arquivo local conferido. Guarde outra cópia fora deste computador.')
})
function validate(file){
  return run(async valid=>{
    invalidate();firmware=null;$('firmware').textContent='Verificando…'
    try{
      if(file)requireOK(file.size===LENGTH,'Tamanho não autorizado.')
      const src=file||await fetch(LITE?'H.bin':'H4.dfu',{cache:'no-store'})
      const bytes=new Uint8Array(await src.arrayBuffer())
      await checkFirmware(bytes);valid();firmware=bytes
      $('firmware').textContent='SHA-256 confirmado • '+SHA
      report(!LITE?'DfuSe, CRC, SHA-256 e partes A/B conferidos. Faça o backup e o ensaio antes de instalar.':'BIN e limite de páginas conferidos. Faça o backup e o ensaio antes de instalar.')
    }catch(e){$('firmware').textContent='Imagem recusada.';throw e}
  })
}
$('candidate').onchange=()=>validate($('candidate').files[0])
$('check').onclick=()=>{$('candidate').value='';validate()}
$('trial').onclick=()=>run(async valid=>{
  requireOK(confirmed&&copy&&firmware,'Salve e reabra o backup antes de continuar.')
  await rehearse(copy,digest,firmware,n=>{valid();$('progress').value=n});valid()
  rehearsed=true
  report('Ensaio em RAM concluído. Imagem, áreas protegidas e restauração verificadas. Nenhuma escrita USB.')
})
$('export').onclick=()=>download($('log').textContent,'diagnostico-'+MODEL+'.txt')
update()
if(crypto.subtle)validate()
else report('Abra por HTTPS para conferir hashes.')
$('compare').onclick=()=>run(async valid=>{
  const a=$('before').files[0],b=$('after').files[0]
  requireOK(a?.size===SIZE && b?.size===SIZE && firmware,'Selecione duas imagens integrais e confira o firmware.')
  const original=new Uint8Array(await a.arrayBuffer())
  await checkBackup(original,$('digest').value.trim().toLowerCase())
  const result=new Uint8Array(await b.arrayBuffer())
  if($('operation').value==='restore')await checkBackup(result,await hash(original))
  else await verify(original,result,firmware)
  valid();report('Arquivos conferidos. A imagem e as regiões protegidas correspondem ao esperado.')
})
$('risk').onchange=update
$('rollback').onchange=()=>{$('risk').checked=false;update()}
window.addEventListener('beforeunload',e=>{
  if(writing){e.preventDefault();e.returnValue=''}
})
for(const id of ['install','restore'])$(id).onclick=async()=>{
  update()
  if($(id).disabled)return
  const restore=id==='restore'
  const action=restore?'RESTAURAR':'INSTALAR'
  const phrase=action+' '+MODEL
  if(prompt('Atenção! A flash do NanoVNA-'+MODEL+' ('+$('rev').value+') será alterada. Uma falha pode impedir o uso. Digite '+phrase+' para confirmar.')!==phrase){
    $('risk').checked=false;update();return
  }
  writing=true
  try{
    await run(async valid=>{
      const device=usb,reader=read
      requireOK($('risk').checked&&reader?.writable&&firmware&&(restore||(confirmed&&rehearsed)),
        'Confirmação incompleta.')
      let backup=copy
      if(restore){
        const file=$('rollback').files[0]
        requireOK(file?.size===SIZE,'Backup de tamanho incompatível.')
        backup=new Uint8Array(await file.arrayBuffer())
      }
      valid()
      await timeout(navigator.locks.request("dipstick-usb",{ifAvailable:true},lock=>{
        requireOK(lock,"Outra aba está gravando.")
        return transaction({read:reader,serial:device.serialNumber,revision:$('rev').value,
        backup,digest,firmware,restore,valid:()=>{
          valid()
          requireOK(device===usb&&device.opened&&writing,'Dispositivo desconectado.')
        },progress:(n,text)=>{
          valid()
          $('job').value=n
          if($('status').textContent!==text)report(text)
        }})}))
      valid()
      invalidate();confirmed=false;copy=null;saved=false
      $('disk').value=$('rollback').value=''
    },true)
  }finally{writing=false;update()}
}
