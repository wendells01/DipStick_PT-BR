import {planned} from './dfuse-h4.mjs?v=201'
import {requireOK,hash,checkBackup,doubleRead,PAGE,SIZE,verify} from './safety.mjs?v=201'

export async function h4Transaction({read,key,backup,digest,firmware,restore,valid,progress}){
  const saved=localStorage.getItem(key)
  requireOK(restore?saved:!saved,restore?'Registro original não encontrado neste navegador.':'Já existe uma instalação. Restaure o backup anterior primeiro.')
  const journal=restore?JSON.parse(saved):{digest,started:0,pending:null}
  await checkBackup(backup,journal.digest)
  const {offsets,image}=planned(backup,firmware)
  // B before A. Leave the reset vector page until last.
  offsets.reverse()
  requireOK(offsets.length>0,'A versão já está instalada.')
  requireOK(Number.isInteger(journal.started)&&journal.started>=0&&journal.started<=offsets.length,'Registro de páginas inválido.')
  const save=()=>{
    const data=JSON.stringify(journal)
    localStorage.setItem(key,data)
    requireOK(localStorage.getItem(key)===data,'Não foi possível salvar o registro de recuperação.')
  }
  const current=await doubleRead(pass=>{valid();return read(pass)})
  valid()
  const expected=current.slice()
  let pages=offsets
  if(restore){
    pages=[]
    for(const [i,p] of offsets.entries()){
      const same=src=>current.subarray(p,p+PAGE).every((v,j)=>v===src[p+j])
      if(same(backup))continue
      requireOK(i<journal.started&&(same(image)||p===journal.pending),'Página alterada fora da transação. Restauração bloqueada.')
      if(p===journal.pending)pages.unshift(p)
      else pages.push(p)
      expected.set(backup.subarray(p,p+PAGE),p)
    }
  }else{
    requireOK(await hash(current)===digest&&current.every((v,i)=>v===backup[i]),'Flash alterada desde o backup.')
    expected.set(image)
  }
  valid()
  requireOK(localStorage.getItem(key)===saved,'Transação em outra aba.')
  save()
  await read.program(expected,current,-1,valid,f=>progress(10+75*f,'Gravando páginas da aplicação…'),restore,{
    pages,firmware,backup,
    before(p,i){
      if(!restore)journal.started=i+1
      journal.pending=p
      save()
    }
  })
  valid()
  progress(90,'Verificando a flash inteira…')
  const after=await doubleRead(pass=>{valid();return read(pass)})
  requireOK(after.length===SIZE&&after.every((v,i)=>v===expected[i])&&await hash(after)===await hash(expected),'Retorno divergente. Permaneça em DFU.')
  if(!restore)await verify(current,after,firmware)
  valid()
  if(restore)localStorage.removeItem(key)
  else{journal.pending=null;save()}
  progress(100,(restore?'Restauração':'Instalação')+' verificada. Desconecte e reinicie manualmente.')
}
