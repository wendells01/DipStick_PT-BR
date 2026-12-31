import {planned} from './dfuse-h4.mjs?v=201'
import {checkBackup,checkFirmware,hash,requireOK,doubleRead,MODEL,PAGE,BASE,SIZE,checkMap} from './safety.mjs?v=201'

// The segment driver has no WebUSB handle. Address authorization comes from
// the reviewed image, never from the journal or the backup contents.
export async function rehearsalH4(backup,digest,firmware,progress,interrupt=()=>{},resume=null){
  requireOK(MODEL==='H4','Modelo incompatível')
  await checkBackup(backup,digest)
  await checkFirmware(firmware)
  const {image,offsets}=planned(backup,firmware)
  const memory=new Uint8Array(resume??backup)
  const sha=await hash(firmware), key='dipstick-dt201-ensaio-'+digest
  const journal=resume?JSON.parse(localStorage.getItem(key)):
    {backup:digest,firmware:sha,state:'ensaio',pages:[]}
  const save=()=>{
    const value=JSON.stringify(journal)
    localStorage.setItem(key,value)
    requireOK(localStorage.getItem(key)===value,'Diário de recuperação indisponível.')
  }
  const read=async()=>memory.slice()
  const verify=async expected=>{
    const actual=await doubleRead(read)
    requireOK(actual.every((v,i)=>v===expected[i]),'Leitura de retorno divergente')
  }
  if(resume){
    requireOK(journal?.backup===digest&&journal.firmware===sha&&
      ['ensaio','restaurando'].includes(journal.state)&&Array.isArray(journal.pages)&&
      journal.pages.every((p,i)=>p===offsets[i]),'Diário incompatível.')
    const actual=await doubleRead(read)
    const pending=new Set(journal.pages)
    for(let p=0;p<actual.length;p+=PAGE){
      const block=actual.subarray(p,p+PAGE)
      const matches=src=>block.every((v,j)=>v===src[p+j])
      requireOK(matches(backup)||pending.has(p)&&(matches(image)||p===journal.pending),
        'Alteração fora da transação. Recuperação bloqueada.')
    }
  }
  const {dfu,dfuse}=globalThis
  const dev=new dfuse.Device(null,{interface:{interfaceNumber:0},
    name:'@Internal Flash /0x08000000/'+SIZE/PAGE+'*002Kg'})
  checkMap(dev.memoryInfo)
  dev.logDebug=dev.logProgress=dev.logInfo=()=>{}
  dev.poll_until_idle=async()=>({status:dfu.STATUS_OK})
  dev.poll_until=async()=>({state:dfu.dfuMANIFEST})
  async function write(p,src,phase){
    requireOK(offsets.includes(p)&&p%PAGE===0&&(p<0x23800||p>=0x28000&&p<0x2d800),'Página protegida')
    journal.pending=p
    save()
    let erased=false,positioned=false,written=false
    dev.startAddress=BASE+p
    dev.dfuseCommand=async(command,address,width)=>{
      requireOK(address===BASE+p&&width===4,'Endereço fora da página autorizada.')
      if(command===dfuse.ERASE_SECTOR){
        requireOK(!erased,'Apagamento duplicado.')
        memory.fill(255,p,p+PAGE)
        erased=true
        interrupt(phase,p,memory)
      }else{
        requireOK(command===dfuse.SET_ADDRESS&&erased,'Sequência DfuSe inválida.')
        positioned=true
      }
    }
    dev.download=async(data,block)=>{
      if(!block&&!data.byteLength&&written)return 0
      const chunk=new Uint8Array(data)
      requireOK(positioned&&!written&&block===2&&chunk.length===PAGE&&
        chunk.every((v,i)=>v===src[p+i]),'Bloco DfuSe fora da transação.')
      memory.set(chunk,p)
      written=true
      return PAGE
    }
    await dev.do_download(PAGE,src.slice(p,p+PAGE).buffer,false)
    requireOK(written,'Nenhum bloco transferido.')
    requireOK(memory.subarray(p,p+PAGE).every((v,j)=>v===src[p+j]),'Falha ao conferir página')
    journal.pending=null
    save()
  }
  save()
  try{
    if(!resume){
      for(const p of offsets){
        journal.pages.push(p)
        await write(p,image,'instalação')
        progress(50*journal.pages.length/offsets.length)
      }
      await verify(image)
    }
  }finally{
    journal.state='restaurando'
    save()
    for(const p of [...journal.pages].reverse()){
      await write(p,backup,'restauração')
      journal.pages.pop()
      save()
      progress(100-50*journal.pages.length/offsets.length)
    }
    await verify(backup)
    journal.state='restaurado'
    save()
  }
}
