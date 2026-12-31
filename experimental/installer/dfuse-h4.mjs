import {H4} from './h4-image.mjs?v=201'
const base=0x08000000, page=2048, size=262144
function assert(ok,msg){if(!ok)throw Error(msg)}
export function crc(bytes){
  let c=0xffffffff
  for(const byte of bytes){
    c^=byte
    for(let n=0;n<8;n++) c=(c>>>1)^((c&1)?0xedb88320:0)
  }
  return c>>>0
}
export function parse(bytes){
  const end=bytes.length-16
  assert(end>=325 && end<=0x29000+301,'Tamanho DfuSe inválido')
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
  const u=i=>d.getUint32(i,true), tag=(i,s)=>[...s].every((c,j)=>bytes[i+j]===c.charCodeAt(0))
  assert(tag(0,'DfuSe')&&bytes[5]===1&&u(6)===end&&bytes[10]===1&&tag(11,'Target')&&bytes[17]===0&&u(18)===1&&u(277)===end-285&&u(281)===2,'Cabeçalho DfuSe inválido')
  assert(u(end)===0xdf110000&&u(end+4)===0x011a0483&&tag(end+8,'UFD')&&bytes[end+11]===16,'Sufixo STM32 inválido')
  assert(crc(bytes.subarray(0,end+12))===u(end+12),'CRC incorreto')
  let i=285
  const parts=[]
  for(const [offset,limit] of [[0,0x23800],[0x28000,0x2d800]]){
    assert(i+8<=end&&u(i)===base+offset,'Endereço não autorizado')
    const length=u(i+4)
    i+=8
    assert(length>=16&&i+length<=end&&offset+Math.ceil(length/page)*page<=limit,'Tamanho invade região protegida')
    parts.push({offset,data:bytes.subarray(i,i+length),start:i})
    i+=length
  }
  const [a,b]=parts
  assert(i===end&&u(a.start)===0x20000100&&u(a.start+4)===0x080001c1,'Vetores H4 inválidos')
  assert(H4.idOffset+4<=a.data.length&&u(a.start+H4.idOffset)===H4.id&&u(b.start)===0x42325444&&u(b.start+4)===H4.id&&u(end-8)===0xbdcdabbb&&u(end-4)===H4.id,'Partes A e B incompatíveis')
  return parts
}
export function planned(backup,bytes){
  assert(backup.length===size,'Backup incompleto')
  const image=new Uint8Array(backup), offsets=[]
  for(const {offset,data} of parse(bytes)){
    const end=offset+Math.ceil(data.length/page)*page
    image.fill(255,offset,end)
    image.set(data,offset)
    for(let p=offset;p<end;p+=page)
      if(image.subarray(p,p+page).some((v,j)=>v!==backup[p+j])) offsets.push(p)
  }
  return {image,offsets}
}
