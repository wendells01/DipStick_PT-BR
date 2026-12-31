import {checkFirmware,hash,LITE,BASE,SIZE,PAGE,LENGTH,checkRange,checkMap,requireOK} from './safety.mjs?v=201'
export async function openReader(usb,progress,log=()=>{}){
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
  log('Mapa DFU '+String(s.name).slice(0,120))
  requireOK(/^@Internal Flash\s*\/\s*0x08000000\s*\/\s*0*(?:128|64)\s*\*\s*0*2\s*K\s*g\s*$/.test(s.name),'Descritor de flash desconhecido ou capacidade não garantida.')
  const dev=new dfuse.Device(usb,s)
  checkMap(dev.memoryInfo)
  log('Abrindo a interface USB de flash interna…')
  await dev.open()
  const cfg=dfu.parseConfigurationDescriptor(await dev.readConfigurationDescriptor(0))
  const func=cfg.descriptors.find(d=>d.bDescriptorType===0x21&&d.bcdDFUVersion===0x011a)
  log('DfuSe '+(func?.bcdDFUVersion?.toString(16)??'não reconhecido')+' • transferência '+(func?.wTransferSize??'?')+' bytes • atributos '+(func?.bmAttributes??'?'))
  requireOK(cfg.bConfigurationValue===1&&func&&(func.bmAttributes&2)&&[1024,PAGE].includes(func.wTransferSize),
    'Dispositivo sem suporte confirmado à leitura DfuSe em blocos de 1 ou 2 KiB.')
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
    requireOK(usb.opened,'USB fechado.')
    let state=await dev.getState()
    log('Leitura '+pass+' • estado DFU '+state)
    // Never send GETSTATUS in a pending download/manifestation state.
    if(state===dfu.dfuERROR && pass===1){
      const status=await dev.getStatus()
      log('Erro DFU anterior '+status.status)
      requireOK(status.status!==11,'Leitura recusada (errVENDOR). Não altere a proteção da flash.')
      await dev.clearStatus()
      state=await dev.getState()
    }
    if(state===dfu.dfuUPLOAD_IDLE && pass===1){
      await dev.abortToIdle()
      state=await dev.getState()
    }
    requireOK(state===dfu.dfuIDLE,'DFU ocupado ou em erro ('+state+'). Reconecte o aparelho em DFU.')
    let received=0
    dev.logProgress=n=>{received=n;progress(pass,n)}
    try{
      const bytes=new Uint8Array(await (await dev.do_upload(func.wTransferSize,SIZE)).arrayBuffer())
      requireOK(bytes.length===SIZE,'Leitura incompleta.')
      return bytes
    }catch(error){
      log('Falha na leitura '+pass+' após '+received+' de '+SIZE+' bytes.')
      if(usb.opened && await dev.getState().catch(()=>null)===dfu.dfuERROR){
        const status=await dev.getStatus()
        log('Código DFU '+status.status)
        requireOK(status.status!==11,'Leitura recusada (errVENDOR). Não altere a proteção da flash.')
      }
      throw error
    }
  }
  read.writable= func.wTransferSize===PAGE && !!(func.bmAttributes&1) && !!usb.serialNumber?.trim()
  // A 128 KiB descriptor alone does not identify an F072. Only serials
  // independently verified on the bench may start a new Lite installation.
  read.identified=!LITE
  if(LITE&&read.writable){
    try{
      const res=await fetch(new URL('./lite-devices.json',import.meta.url),{cache:'no-store'})
      const devices=res.ok?await res.json():[]
      const id=await hash(new TextEncoder().encode('F072/'+usb.serialNumber))
      read.identified=Array.isArray(devices)&&devices.includes(id)
    }catch{log('Não foi possível consultar a lista de placas verificadas.')}
  }
  read.registered=read.identified
  read.program=async (image,current,first,valid,tick,restore,plan)=>{
    requireOK(read.identified||restore===true,'Placa não identificada para instalação.')
    checkMap(dev.memoryInfo)
    requireOK(read.writable&&!page&&current.length===SIZE,'Gravação indisponível.')
    dev.logProgress=()=>{}
    const offsets=[]
    if(LITE){
      const limit=image.length
      checkRange(limit)
      const lengths=[Math.ceil(LENGTH/PAGE), (await import('./legacy-lite.mjs?v=201')).pages.length,
        (await import('./legacy-lite-pt2.mjs?v=201')).pages.length]
      requireOK(lengths.includes(limit/PAGE),'Quantidade de páginas não autorizada.')
      for(let i=limit-PAGE;i>=0;i-=PAGE){
        if(image.subarray(i,i+PAGE).every((v,j)=>v===current[i+j]))continue
        if(i===first)offsets.unshift(i)
        else offsets.push(i)
      }
    }else{
      const {planned}=await import('./dfuse-h4.mjs?v=201')
      await checkFirmware(plan.firmware)
      const allowed=planned(plan.backup,plan.firmware)
      const target=restore?plan.backup:allowed.image
      for(const p of plan.pages){
        requireOK(allowed.offsets.includes(p)&&!offsets.includes(p)&&image.length===SIZE&&
          image.subarray(p,p+PAGE).every((v,j)=>v===target[p+j]),'Página ou conteúdo não autorizado.')
        offsets.push(p)
      }
    }
    try{
      for(const [index,offset] of offsets.entries()){
        valid()
        if(!LITE){
          requireOK(offset%PAGE===0&&offset>=0&&(offset+PAGE<=0x23800||offset>=0x28000&&offset+PAGE<=0x2d800),'Região protegida.')
          plan.before(offset,index)
        }
        const address=BASE+offset
        page={address,valid,bytes:image.slice(offset,offset+PAGE)}
        await dev.erase(address,PAGE)
        await dev.dfuseCommand(dfuse.SET_ADDRESS,address,4)
        await dev.download(page.bytes.buffer,2)
        const result=await dev.poll_until_idle(dfu.dfuDNLOAD_IDLE)
        requireOK(result.state===dfu.dfuDNLOAD_IDLE && result.status===dfu.STATUS_OK,
          'Erro de programação em 0x'+address.toString(16))
        // Keep this sector pending until the device actually returns its bytes.
        valid()
        dev.startAddress=address
        try{
          const actual=new Uint8Array(await (await dev.do_upload(PAGE,PAGE)).arrayBuffer())
          requireOK(actual.length===PAGE&&actual.every((v,i)=>v===page.bytes[i]),
            'Página divergente em 0x'+address.toString(16)+'. Restaure o backup em DFU.')
        }finally{dev.startAddress=BASE}
        tick((index+1)/offsets.length)
      }
      await dev.abortToIdle()
    }finally{page=null}
  }
  return read
}
