import {rehearse} from './rehearsal.mjs'
import {SIZE,SHA,hash,checkFirmware,checkBackup,doubleRead,verify,requireOK} from './safety.mjs'
import {openReader} from './reader.mjs'
const $=id=>document.getElementById(id)
const supported=!!(isSecureContext && navigator.usb && crypto.subtle)
let usb,read,copy,digest,firmware,busy=false,saved=false,confirmed=false,session=0
function report(text){
  $('status').textContent=text
  $('log').textContent+=new Date().toLocaleTimeString('pt-BR')+'  '+text+'\n'
  $('log').scrollTop=$('log').scrollHeight
}
function update(){
  const allowed=$('model').value==='H4' && ['4.2','4.3_MS','4.4_ZK'].includes($('rev').value)&&$('confirm').checked
  for(const id of ['model','rev','confirm'])$(id).disabled=!!usb||busy
  $('connect').disabled=!allowed||!supported||!!usb||busy
  $('disconnect').disabled=!usb
  $('read').disabled=!read||busy
  $('save').disabled=!copy||busy
  $('disk').disabled=!saved||busy
  $('trial').disabled=!confirmed||!firmware||busy
  $('candidate').disabled=$('check').disabled=busy||!crypto.subtle
}
function reset(){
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
  report('USB desconectado. Sessão invalidada. Conecte e refaça as duas leituras.')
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
      report('Operação interrompida. '+(e.message||String(e)))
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
$('compat').textContent=supported?'WebUSB disponível. Somente leitura física.':
  'Para USB, use Chrome ou Edge no computador via HTTPS ou localhost. No iPhone, use o simulador.'
for(const id of ['model','rev','confirm'])$(id).onchange=()=>{
  if(id!=='confirm')$('confirm').checked=false
  if($('model').value==='other'||$('rev').value==='other')report('Modelo ou revisão sem suporte. Conexão bloqueada.')
  update()
}
navigator.usb?.addEventListener('disconnect',e=>{if(usb===e.device)disconnect()})
$('disconnect').onclick=disconnect
$('connect').onclick=()=>run(async valid=>{
  const selected=await navigator.usb.requestDevice({filters:[{vendorId:0x0483,productId:0xdf11}]})
  valid();usb=selected;update()
  report('STM32 selecionado. Conferindo a interface e o mapa…')
  const reader=await timeout(openReader(usb,(pass,n)=>{
    valid();$('progress').value=100*((pass-1)*SIZE+n)/(2*SIZE)
  }))
  valid();read=reader
  report('H4 '+$('rev').value+' informado. DFU 0483:df11 • flash interna de 128 páginas de 2 KiB.')
},true)
$('read').onclick=()=>run(async valid=>{
  saved=confirmed=false;copy=digest=null
  $('disk').value=$('backup').textContent=''
  const data=await timeout(doubleRead(async pass=>{
    valid();report('Leitura '+pass+' de 2…')
    return read(pass)
  }))
  const sum=await hash(data)
  await checkBackup(data,sum)
  valid();copy=data;digest=sum
  $('backup').textContent='SHA-256 • '+sum
  report('Duas leituras idênticas. Salve o backup e reabra a cópia.')
},true)
$('save').onclick=()=>{
  download(copy,'H4-'+$('rev').value+'-'+digest+'.bin')
  saved=true;update()
}
$('disk').onchange=()=>run(async valid=>{
  confirmed=false
  const f=$('disk').files[0]
  requireOK(f?.size===SIZE,'Backup deve ter 262144 bytes.')
  await checkBackup(new Uint8Array(await f.arrayBuffer()),digest)
  valid();confirmed=true
  report('Arquivo local conferido. Guarde outra cópia fora deste computador.')
})
function validate(file){
  return run(async valid=>{
    firmware=null;$('firmware').textContent='Verificando…'
    try{
      if(file)requireOK(file.size===143144,'Tamanho não autorizado.')
      const src=file||await fetch('H4.bin',{cache:'no-store'})
      const bytes=new Uint8Array(await src.arrayBuffer())
      await checkFirmware(bytes);valid();firmware=bytes
      $('firmware').textContent='SHA-256 confirmado • '+SHA
      report('BIN e limite de páginas conferidos. Escrita física bloqueada.')
    }catch(e){$('firmware').textContent='Imagem recusada.';throw e}
  })
}
$('candidate').onchange=()=>validate($('candidate').files[0])
$('check').onclick=()=>{$('candidate').value='';validate()}
$('trial').onclick=()=>run(async valid=>{
  requireOK(confirmed&&copy&&firmware,'Salve e reabra o backup antes de continuar.')
  await rehearse(copy,digest,firmware,n=>{valid();$('progress').value=n});valid()
  report('Ensaio em RAM concluído. Imagem, áreas protegidas e restauração verificadas. Nenhuma escrita USB.')
})
$('export').onclick=()=>download($('log').textContent,'diagnostico-h4.txt')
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
