import {MODEL,SHA,SIZE,PAGE,LENGTH,checkFirmware,checkBackup,verify,hash,requireOK,doubleRead} from './safety.mjs?v=6'

const end=Math.ceil(LENGTH/PAGE)*PAGE
export async function transaction({read,serial,revision,backup,digest,firmware,restore,valid,progress}){
  requireOK(read.writable && serial?.trim(),'Sem número de série ou suporte à gravação.')
  const record=async sha=>'dipstick-v1-'+await hash(new TextEncoder().encode([MODEL,revision,serial,sha].join('/')))
  let key=await record(SHA),previous=null
  if(restore && MODEL==='H' && localStorage.getItem(key)!==await hash(backup)){
    // Support rollback of rev. 1 without authorizing its BIN for installation.
    const legacy=await import('./legacy-lite.mjs')
    const oldKey=await record(legacy.sha)
    if(localStorage.getItem(oldKey)===await hash(backup)){
      key=oldKey
      previous=legacy.pages
    }
  }
  await checkFirmware(firmware)
  const originalHash=restore?localStorage.getItem(key):digest
  requireOK(originalHash,'Sem registro da instalação neste navegador para este aparelho.')
  await checkBackup(backup,originalHash)
  progress(0,'Conferindo o aparelho novamente…')
  const current=await doubleRead(pass=>{valid();return read(pass)})
  valid()
  const expected=current.slice()
  let first=-1
  if(restore){
    expected.set(backup.subarray(0,end))
    if(current.every((v,i)=>v===expected[i])){
      localStorage.removeItem(key)
      progress(100,'Restauração verificada por dupla leitura. A aplicação original já está presente.')
      return
    }
    // Reject unrelated firmware. An interrupted transfer may leave one
    // partly programmed sector between the original and installed pages.
    let partial=0
    for(let i=0;i<end;i+=PAGE){
      const page=current.subarray(i,i+PAGE)
      if(page.every((v,j)=>v===backup[i+j]))continue
      const installed=previous?await hash(page)===previous[i/PAGE]:page.every((v,j)=>v===(firmware[i+j]??255))
      if(!installed){partial++;first=i}
    }
    requireOK(partial<=1,'A aplicação mudou fora deste instalador. Verifique o backup manualmente.')
  }else{
    requireOK(await hash(current)===digest,'A flash mudou desde o backup.')
    expected.fill(255,0,end)
    expected.set(firmware)
    requireOK(!current.every((v,i)=>v===expected[i]),'Esta versão já está instalada.')
    requireOK(!localStorage.getItem(key)||localStorage.getItem(key)===digest,
      'Já existe outra instalação registrada. Restaure a original antes de prosseguir.')
    localStorage.setItem(key,digest)
    requireOK(localStorage.getItem(key)===digest,'Não foi possível registrar a recuperação local.')
  }
  valid()
  await read.program(expected.slice(0,end),current,first,valid,f=>progress(10+75*f,'Gravando páginas da aplicação…'))
  valid()
  progress(90,'Relendo e verificando toda a flash…')
  const after=await read(3)
  requireOK(after.length===SIZE && after.every((v,i)=>v===expected[i]),'Falha na leitura de retorno. Permaneça em DFU.')
  if(!restore)await verify(current,after,firmware)
  requireOK(await hash(after)===await hash(expected),'SHA-256 de retorno divergente.')
  valid()
  if(restore)localStorage.removeItem(key)
  progress(100,(restore?'Restauração':'Instalação')+' verificada. Desconecte o USB e reinicie manualmente.')
}
