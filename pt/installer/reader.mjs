import {BASE,SIZE,checkMap,requireOK} from './safety.mjs'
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
  // DfuSe upload needs a SET_ADDRESS download. Reject every other outbound payload.
  const send=dev.download.bind(dev)
  dev.download=(data,block)=>{
    const d=new DataView(data)
    requireOK(block===0&&d.byteLength===5&&d.getUint8(0)===dfuse.SET_ADDRESS&&d.getUint32(1,true)===BASE,
      'Operação de escrita bloqueada.')
    return send(data,block)
  }
  dev.erase=dev.do_download=()=>{throw Error('Gravação física bloqueada.')}
  await dev.open()
  const cfg=dfu.parseConfigurationDescriptor(await dev.readConfigurationDescriptor(0))
  const func=cfg.descriptors.find(d=>d.bDescriptorType===0x21&&d.bcdDFUVersion===0x011a)
  requireOK(cfg.bConfigurationValue===1&&func&&(func.bmAttributes&2)&&func.wTransferSize===2048,
    'Dispositivo sem suporte confirmado à leitura DfuSe de 2 KiB.')
  dev.startAddress=BASE
  dev.logDebug=dev.logInfo=()=>{}
  return async pass=>{
    requireOK(usb.opened && await dev.getState()===dfu.dfuIDLE,'DFU ocupado ou em erro. Reconecte o aparelho.')
    dev.logProgress=n=>progress(pass,n)
    return new Uint8Array(await (await dev.do_upload(func.wTransferSize,SIZE)).arrayBuffer())
  }
}
