import {H4} from './h4-image.mjs?v=201'
import {parse,planned} from './dfuse-h4.mjs?v=201'
// Allowlist reviewed against the linker map for each target. Never derive from an uploaded file.
export const LITE=new URLSearchParams(globalThis.location?.search).get('model')==='H'
export const MODEL=LITE?'H':'H4', LENGTH=LITE?89760:H4.length
export const BASE=0x08000000, SIZE=LITE?131072:262144, PAGE=2048, STOCK=LITE?0x08018000:0x08023800
export const SHA=LITE?'5e7c7e00c3f4cb7881bba9fa6bf51f995e0f0ce37c644e9be18019165fea217a':H4.sha
export function requireOK(ok,msg){if(!ok)throw new Error(msg)}
export async function hash(bytes){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
export function checkMap(map){
  const s=map?.segments?.[0]
  requireOK(map?.name==='Internal Flash' && map.segments.length===1 && s?.start===BASE &&
    s.end===BASE+SIZE && s.sectorSize===PAGE && s.readable && s.writable && s.erasable,
    'Mapa incompatível. Exigimos flash interna de '+SIZE/1024+' KiB e páginas de 2 KiB.')
}
export function checkRange(length){
  requireOK(Number.isSafeInteger(length)&&length>=8&&BASE+Math.ceil(length/PAGE)*PAGE<=STOCK,
    'A imagem ou sua última página invade a área reservada.')
}
export async function checkFirmware(bytes){
  if(!LITE){
    parse(bytes)
    requireOK(bytes.length===LENGTH&&await hash(bytes)===SHA,'DfuSe H4 não autorizado')
    return
  }
  checkRange(bytes.length)
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  requireOK(bytes.length===LENGTH && data.getUint32(0,true)===0x20000100 &&
    data.getUint32(4,true)===(LITE?0x080000c1:0x080001c1) && await hash(bytes)===SHA,
    'Imagem incompatível. Somente o BIN '+MODEL+' PT-BR autorizado é aceito.')
}
export async function doubleRead(read){
  const a=(await read(1)).slice()
  requireOK(a.length===SIZE,'Primeira leitura incompleta.')
  const b=await read(2)
  requireOK(b.length===SIZE && await hash(a)===await hash(b) && a.every((v,i)=>v===b[i]),
    'Leituras divergentes ou incompletas. Reinicie a conexão.')
  return a
}
export async function verify(before,after,firmware){
  await checkFirmware(firmware)
  requireOK(before.length===SIZE && after.length===SIZE,'Leitura de verificação incompleta.')
  if(!LITE){
    const {image}=planned(before,firmware)
    requireOK(image.every((v,i)=>after[i]===v),'Falha na imagem ou nas áreas protegidas.')
    return
  }
  const end=Math.ceil(firmware.length/PAGE)*PAGE
  requireOK(await hash(after.slice(0,firmware.length))===SHA &&
    after.subarray(firmware.length,end).every(v=>v===255) &&
    before.subarray(end).every((v,i)=>v===after[end+i]),
    'Falha na verificação da imagem, da página final ou das regiões preservadas.')
}
export async function checkBackup(bytes,digest){
  requireOK(bytes.length===SIZE && await hash(bytes)===digest,'Backup diferente das duas leituras.')
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const sp=d.getUint32(0,true), pc=d.getUint32(4,true)
  requireOK(sp>0x20000000 && sp<=(LITE?0x20004000:0x2000a000) && !(sp%4) && pc>BASE && pc<BASE+SIZE && pc%2,
    'Vetores inválidos. Não use esta cópia para restaurar.')
}
