// Allowlist reviewed against the linker map of 07f56b2. Never derive from an uploaded file.
export const BASE=0x08000000, SIZE=262144, PAGE=2048, STOCK=0x08023800
export const SHA='1a9dd0d0f450f7c45aa5b706ac7584fbfdbc058615dfa308f851943088a5b3f4'
export function requireOK(ok,msg){if(!ok)throw new Error(msg)}
export async function hash(bytes){
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
export function checkMap(map){
  const s=map?.segments?.[0]
  requireOK(map?.name==='Internal Flash' && map.segments.length===1 && s?.start===BASE &&
    s.end===BASE+SIZE && s.sectorSize===PAGE && s.readable && s.writable && s.erasable,
    'Mapa incompatível. Exigimos flash interna de 256 KiB e páginas de 2 KiB.')
}
export function checkRange(length){
  requireOK(Number.isSafeInteger(length)&&length>=8&&BASE+Math.ceil(length/PAGE)*PAGE<=STOCK,
    'A imagem ou sua última página invade a área reservada.')
}
export async function checkFirmware(bytes){
  checkRange(bytes.length)
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  requireOK(bytes.length===143144 && data.getUint32(0,true)===0x20000100 &&
    data.getUint32(4,true)===0x080001c1 && await hash(bytes)===SHA,
    'Imagem incompatível. Somente o BIN H4 DT-1.17 PT-BR autorizado é aceito.')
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
  requireOK(sp>0x20000000 && sp<=0x2000a000 && !(sp%4) && pc>BASE && pc<BASE+SIZE && pc%2,
    'Vetores inválidos. Não use esta cópia para restaurar.')
}
