import {LITE,SIZE,BASE,PAGE,STOCK,checkBackup,checkFirmware,checkMap,checkRange,verify,requireOK} from './safety.mjs?v=201'

// WebDFU owns the page/transfer loop. Its transport here has no USB handle.
export async function rehearse(backup,digest,firmware,progress){
  if(!LITE) return (await import('./ram-h4.mjs?v=201')).rehearsalH4(backup,digest,firmware,progress)
  await checkBackup(backup,digest)
  await checkFirmware(firmware)
  const {dfu,dfuse}=window
  const memory=backup.slice()
  const dev=new dfuse.Device(null,{interface:{interfaceNumber:0},name:'@Internal Flash /0x08000000/'+SIZE/PAGE+'*002Kg'})
  checkMap(dev.memoryInfo)
  dev.startAddress=BASE
  let offset=0,limit=0,phase=0
  dev.logInfo=()=>{}
  dev.logProgress=(n,total)=>{if(total)progress(phase*50+50*n/total)}
  dev.dfuseCommand=async(command,address)=>{
    requireOK(address>=BASE && address<STOCK && (address-BASE)%PAGE===0,'Endereço fora da aplicação.')
    offset=address-BASE
    requireOK(offset+PAGE<=limit,'Página fora da operação.')
    if(command===dfuse.ERASE_SECTOR)memory.fill(255,offset,offset+PAGE)
    else requireOK(command===dfuse.SET_ADDRESS,'Comando inesperado.')
  }
  dev.download=async(data,block)=>{
    if(!data.byteLength && !block)return 0
    requireOK(block===2 && data.byteLength<=PAGE && offset+data.byteLength<=limit,'Bloco inválido.')
    memory.set(new Uint8Array(data),offset)
    return data.byteLength
  }
  dev.poll_until_idle=async()=>({status:dfu.STATUS_OK})
  dev.poll_until=async()=>({state:dfu.dfuMANIFEST})
  async function program(bytes){
    checkRange(bytes.length)
    limit=Math.ceil(bytes.length/PAGE)*PAGE
    await dev.do_download(PAGE,bytes.slice().buffer,false)
  }
  await program(firmware)
  await verify(backup,memory.slice(),firmware)
  phase=1
  // Roll back only the pages touched. Never send a whole flash backup as firmware.
  await program(backup.slice(0,limit))
  await checkBackup(memory.slice(),digest)
}
