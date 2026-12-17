import {BASE,SIZE,PAGE,LENGTH,checkRange,checkMap,requireOK} from './safety.mjs'
export async function openReader(usb,progress){
  const {dfu,dfuse}=window
  requireOK(usb.vendorId===0x0483&&usb.productId===0xdf11,'Identificador USB incompatível.')
  const choices=dfu.findDeviceDfuInterfaces(usb).filter(s=>s.alternate.interfaceProtocol===2&&
    s.alternate.alternateSetting===0&&s.interface.interfaceNumber===0&&s.configuration.configurationValue===1)
  requireOK(choices.length===1,'Interface DFU ausente ou ambígua.')
  const [s]=choices
  if(!s.name){
    await usb.open()
    await usb.selectConfiguration(1)
    s.name=(await new dfu.Device(usb,s).readInterfaceNames())?.[1]?.[0]?.[0]
    await usb.close()
  }
  requireOK(/^@Internal Flash\s*\/0x08000000\/0*(?:128|64)\*0*2Kg\s*$/.test(s.name),'Descritor de flash desconhecido ou capacidade não garantida.')
  const dev=new dfuse.Device(usb,s)
  checkMap(dev.memoryInfo)
  await dev.open()
  const cfg=dfu.parseConfigurationDescriptor(await dev.readConfigurationDescriptor(0))
  const func=cfg.descriptors.find(d=>d.bDescriptorType===0x21&&d.bcdDFUVersion===0x011a)
  requireOK(cfg.bConfigurationValue===1&&func&&(func.bmAttributes&2)&&func.wTransferSize===2048,
    'Dispositivo sem suporte confirmado à leitura DfuSe de 2 KiB.')
  dev.startAddress=BASE
  dev.logDebug=dev.logInfo=()=>{}
  // The only outbound data allowed is a pointer for reads, or the exact
  // sector command / page selected by the verified transaction below.
  let page=null
  const send=dev.download.bind(dev)
  dev.download=async(data,block)=>{
    const d=new DataView(data)
    if(page)page.valid()
    if(block===0){
      requireOK(d.byteLength===5 && d.getUint32(1,true)===(page?.address??BASE) &&
        (d.getUint8(0)===dfuse.SET_ADDRESS || (page && d.getUint8(0)===dfuse.ERASE_SECTOR)),
        'Comando ou endereço proibido.')
    }else{
      requireOK(page && block===2 && data.byteLength===PAGE &&
        page.bytes.every((v,i)=>d.getUint8(i)===v),'Bloco fora da transação.')
    }
    const n=await send(data,block)
    requireOK(n===data.byteLength,'Transferência incompleta.')
    return n
  }
  const read=async pass=>{
    requireOK(usb.opened && await dev.getState()===dfu.dfuIDLE,'DFU ocupado ou em erro. Reconecte o aparelho.')
    dev.logProgress=n=>progress(pass,n)
    return new Uint8Array(await (await dev.do_upload(func.wTransferSize,SIZE)).arrayBuffer())
  }
  read.writable=!!(func.bmAttributes&1) && !!usb.serialNumber?.trim()
  read.program=async (image,current,first,valid,tick)=>{
    const limit=Math.ceil(LENGTH/PAGE)*PAGE
    checkRange(limit)
    checkMap(dev.memoryInfo)
    requireOK(read.writable && image.length===limit && !page,'Gravação indisponível.')
    dev.logProgress=()=>{}
    // WebDFU do_download manifests immediately. Use its sector primitives
    // instead, leaving DFU active for readback. Recover any interrupted sector first.
    const offsets=[]
    for(let i=limit-PAGE;i>=0;i-=PAGE){
      if(image.subarray(i,i+PAGE).every((v,j)=>v===current[i+j]))continue
      if(i===first)offsets.unshift(i)
      else offsets.push(i)
    }
    try{
      for(const [index,offset] of offsets.entries()){
        valid()
        const address=BASE+offset
        page={address,valid,bytes:image.slice(offset,offset+PAGE)}
        await dev.erase(address,PAGE)
        await dev.dfuseCommand(dfuse.SET_ADDRESS,address,4)
        await dev.download(page.bytes.buffer,2)
        const result=await dev.poll_until_idle(dfu.dfuDNLOAD_IDLE)
        requireOK(result.state===dfu.dfuDNLOAD_IDLE && result.status===dfu.STATUS_OK,
          'Erro de programação em 0x'+address.toString(16))
        tick((index+1)/offsets.length)
      }
      await dev.abortToIdle()
    }finally{page=null}
  }
  return read
}
