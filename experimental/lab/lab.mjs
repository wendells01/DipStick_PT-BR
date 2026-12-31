const $=id=>document.getElementById(id),all=s=>document.querySelectorAll(s)
const lite=new URLSearchParams(location.search).get('model')==='H'
$('home').href='../?model='+(lite?'H':'H4')
const lcd=$('lcd'), en=document.querySelector('#english canvas')
const modes=['antenna','game','cal','guide','compare']
const presets=[ // reference cm, resistance, loaded, vertical
 [1000,52,0,0],[505,38,0,1],[270,46,1,1],[980,48,0,0],[264,50,0,1]
]
let previous,mode,modules=[],loading=false,attempts,won,part,step,model,connected,guide
const len=$('length'),kind=$('kind')
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const hz=()=>model===4?27.185:14.175
const view=m=>m.UTF8ToString(m._screen_name())
const code={}
async function load(path){
 if(!code[path]){
  await new Promise((ok,fail)=>{
   const s=document.createElement('script');s.src=path+'.js';s.onload=ok;s.onerror=fail;document.head.append(s)
  })
  code[path]=window.DipStick
 }
 return code[path]({locateFile:()=>path+'.wasm'})
}
function paint(m,c){
 const ctx=c.getContext('2d'),img=ctx.createImageData(c.width,c.height)
 let p=m._pixels()
 for(let i=0;i<img.data.length;i+=4){
  img.data[i]=m.HEAPU8[p++];img.data[i+1]=m.HEAPU8[p++];img.data[i+2]=m.HEAPU8[p++];img.data[i+3]=255
 }
 ctx.putImageData(img,0,0)
}
function environment(){
 const [base,r,q]=presets[model]
 for(const m of modules)m._environment(part,hz(),r,10,.78,.05,3950,0,base,+len.value,q)
 $('ch0').classList.toggle('linked',part!==1||connected)
}
function refresh(){
 const m=modules[0]
 paint(m,lcd)
 if(mode==='compare'){paint(modules[1],en);return}
 if(mode==='cal'){
  step=m._standard()
  const done=view(m)==='CAL_DONE'
  $('calmsg').textContent=done?'Calibração virtual concluída.':view(m)!=='CAL_STEP'?'Reinicie a atividade para calibrar.':m._warning()?'Padrão incorreto. Confira e repita.' :step===3?'Ligue CH0 a CH1 com THRU.':'Conecte '+['OPEN','SHORT','LOAD'][step]+' em CH0.'
  $('measure').disabled=!done&&(view(m)!=='CAL_STEP'||!connected)
  $('measure').textContent=done?'Ver teste de antena':'Medir'
  return
 }
 if(mode==='guide'){highlight();return}
 const valid=view(m)==='CHECK'&&part===0&&m._current_target()===Math.round(hz()*1e6)
 const crop=$('curve')
 crop.hidden=view(m)!=='CHECK'
 if(!crop.hidden&&matchMedia('(max-width:740px)').matches){
  const y=lite?146:291
  crop.width=lcd.width;crop.height=(lite?278:444)-y
  crop.getContext('2d').drawImage(lcd,0,-y)
 }
 const swr=valid?m._reading():0,dip=valid?m._minimum():0
 const ok=dip>0&&Math.abs(dip-hz()*1e6)<=10000&&swr>0&&swr<1.2
 $('aerial').style.color=ok?'var(--mint)':'var(--gold)'
 $('swr').textContent=swr>0?swr.toFixed(2):'—'
 $('dip').textContent=dip?(dip/1e6).toFixed(3)+' MHz':'—'
 $('goal').textContent=hz().toFixed(3)+' MHz'
 $('hint').textContent=!connected?'Cabo solto. Toque em CH0 para reconectar.':!valid?'Retorne ao Teste de antena com a meta original ou reinicie.':ok?'Na meta! A antena ficou verde.':'Arraste a ponta da antena. Observe o vale da curva no NanoVNA.'
 if(mode==='game'&&!won)$('score').textContent=attempts+' tentativas'+(ok?' · Solte para concluir':'')
 return ok
}
function send(k=0,x=0,y=0,ms=0){
 if(loading||!modules.length)return
 for(const m of modules)m._input(k,x,y,ms)
 return refresh()
}
function shape(){
 const [base,,,vertical]=presets[model]
 const frac=(+len.value-base)/(+len.max-base)
 const x=122+frac*42,y=40-frac*21,h=model===3?112:54
 $('wire').setAttribute('d',vertical?'M180 '+y+'V121 '+(model===1?'M180 121l-64 20M180 121l64 20':'')+(model===2?'M180 76c-42 0 42 8 0 10s42 8 0 10s42 9 0 10':''):'M'+(180-x)+' '+h+'L180 54L'+(180+x)+' '+h)
 $('feed').setAttribute('d','M180 150V'+(vertical?121:54))
 document.querySelectorAll('#ends circle').forEach((c,i)=>{
  c.setAttribute('cx',vertical?180:180+(i?x:-x));c.setAttribute('cy',vertical?y:h);c.style.display=vertical&&i?'none':''
 })
 $('dimension').textContent=vertical?'Altura':'Comprimento total'
 $('cm').textContent=(+len.value).toFixed(1).replace('.',',')+' cm'
}
function follow(){
 const mm=Math.round(+len.value*10)
 modules[0]._follow_length(mm,+(model===0||model===3),previous)
 previous=mm
}
function adjust(commit=false){
 if(mode==='antenna')follow()
 shape();environment();const ok=send()
 if(mode==='game'&&commit&&!won){
  attempts++
  if(ok){
   won=true
   const points=Math.max(1,1000-25*(attempts-1)-Math.round(Math.abs(modules[0]._minimum()-27185000)/100))
   $('score').textContent='Concluído · '+points+' pontos em '+attempts+(attempts===1?' tentativa':' tentativas')
  }else refresh()
 }
}
function preset(auto=true){
 model=mode==='game'?4:mode==='antenna'?kind.selectedIndex:0
 const base=presets[model][0],span=base*(model===4?.014:.021)
 len.min=(base-span).toFixed(1);len.max=(base+span).toFixed(1)
 len.value=(base+span*(mode==='game'?(Math.random()<.5?-1:1)*(.45+Math.random()*.4):.53)).toFixed(1)
 attempts=0;won=false;connected=true;part=0
 $('cable').textContent='Desconectar cabo'
 shape();environment()
 modules[0]._exercise(model===4,auto)
 previous=0
 if(mode==='antenna'){follow();modules[0]._input(0,0,0,0)}
 refresh()
}
kind.onchange=()=>preset()
len.oninput=()=>adjust();len.onchange=()=>adjust(true)
for(const [id,n] of [['minus',-1],['plus',1]])$(id).onclick=()=>{len.stepUp(n);adjust(true)}
let drag
$('aerial').onpointerdown=e=>{
 const vertical=presets[model][3],rect=e.currentTarget.getBoundingClientRect()
 drag={start:+len.value,x:e.clientX,y:e.clientY,vertical,sign:e.clientX<rect.left+rect.width/2?-1:1}
 e.currentTarget.setPointerCapture(e.pointerId)
}
$('aerial').onpointermove=e=>{
 if(!drag)return
 const d=drag.vertical?drag.y-e.clientY:(e.clientX-drag.x)*drag.sign
 len.value=drag.start+d*(len.max-len.min)/260;adjust()
}
$('aerial').onpointerup=()=>{drag=null;adjust(true)}
$('aerial').onpointercancel=()=>{drag=null}
$('cable').onclick=()=>{
 connected=!connected;part=connected?0:1
 $('cable').textContent=connected?'Desconectar cabo':'Conectar cabo'
 adjust()
}
$('ch0').onclick=()=>{if(mode==='antenna'||mode==='game')$('cable').click()}
function attach(n){
 part=n;connected=true;environment()
 all('[data-part]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.part===n))
 send()
}
for(const b of all('[data-part]')){
 // Faceted SMA body. Transform the whole connector during drag.
 for(let i=0;i<16;i++){
  const facet=document.createElement('span')
  facet.style.transform='rotateY('+i*22.5+'deg) translateZ(13px)'
  facet.style.filter='brightness('+(0.9+Math.cos(i*Math.PI/8+0.9)*.42)+')'
  b.querySelector('i').append(facet)
 }
 let ghost
 b.onclick=e=>{if(!e.detail)attach(+b.dataset.part)}
 b.onpointerdown=e=>{
  b.setPointerCapture(e.pointerId);ghost=b.cloneNode(true);ghost.removeAttribute('data-part');ghost.className='ghost';document.body.append(ghost)
  $('ch0').classList.add('active');b.onpointermove(e)
 }
 b.onpointermove=e=>{
  if(!ghost)return
  if(!reduced)ghost.querySelector('i').style.transform='rotateX(-25deg) rotateY('+e.clientX+'deg)'
  ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'
 }
 b.onpointerup=b.onpointercancel=e=>{
  ghost?.remove();ghost=null;$('ch0').classList.remove('active')
  const r=$('ch0').getBoundingClientRect(),box=b.getBoundingClientRect()
  if(e.type==='pointerup'&&((Math.abs(e.clientX-r.left-r.width/2)<45&&Math.abs(e.clientY-r.top+23)<58)||(e.clientX>=box.left&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom)))attach(+b.dataset.part)
 }
}
$('measure').onclick=()=>{
 if(view(modules[0])==='CAL_DONE'){
  mode='antenna';kind.selectedIndex=0;layout();preset(false);return
 }
 send(2)
 if(!modules[0]._warning()){
  connected=false;all('[data-part]').forEach(b=>b.setAttribute('aria-pressed',false));$('ch0').classList.remove('linked');refresh()
 }
}
$('split').oninput=e=>$('pair').style.setProperty('--split',e.target.value+'%')
const lessons=[
 ['Leia a ROE','O número grande é a ROE na frequência desejada. Quanto mais perto de 1, melhor o casamento.',.05,.29],
 ['Localize o mínimo','A linha Melhor ROE mostra onde a curva chegou ao valor mais baixo.',.255,.315],
 ['Escolha a meta','Toque no valor destacado para abrir o teclado e depois use Voltar. O jog também desloca a meta.',.496,.556],
 ['Ajuste o comprimento','Toque na recomendação, informe o comprimento em cm e confirme com OK. Use TIPO para escolher dipolo ou duas medições.',.606,.692],
 ['Confira a curva','A linha vertical marca a frequência. Faça mudanças pequenas e meça de novo.',.70,.91]
]
function highlight(){
 const m=modules[0],check=view(m)==='CHECK',a=lessons[guide]
 $('focus').hidden=!check
 $('number').textContent='ETAPA '+(guide+1)+' / '+lessons.length
 $('lesson').textContent=a[0]
 $('explain').textContent=check?a[1]:'Use Voltar para retornar à medição. Se saiu do teste, reinicie a atividade.'
 $('advance').textContent=guide===4?'Praticar':'Próximo'
 const [top,end]=lite?[[.06,.27],[.27,.32],[.36,.41],[.45,.58],[.58,.87]][guide]:a.slice(2)
 Object.assign($('focus').style,{left:lcd.offsetLeft+'px',top:lcd.offsetTop+top*lcd.clientHeight+'px',width:lcd.clientWidth+'px',height:(end-top)*lcd.clientHeight+'px'})
}
$('advance').onclick=()=>{if(guide===4)return start('antenna');guide++;highlight()}
function layout(){
 for(const b of all('[data-mode]'))b.setAttribute('aria-pressed',b.dataset.mode===mode)
 for(const [id,where] of Object.entries({tuning:['antenna','game'],normal:['antenna'],challenge:['game'],calibration:['cal'],tutorial:['guide'],comparison:['compare'],english:['compare']}))$(id).hidden=!where.includes(mode)
 $('focus').hidden=true
 $('bench').classList.toggle('dual',mode==='compare')
}
async function start(next){
 if(loading)return
 loading=true;mode=next;guide=0;part=0;connected=false
 $('bench').hidden=true;$('loading').hidden=false
 $('loading').textContent='Inicializando o NanoVNA…'
 const dual=mode==='compare',small=lite&&!dual
 try{
  $('radio').classList.remove('boot')
  modules=[await load(dual?'../pt':small?'lite':'pt')]
  if(dual)modules.push(await load('../en'))
  for(const m of modules){m._environment(0,14.05,50,10,.78,.05,3950,0,1000,1000,0);m._start()}
  lcd.width=small?240:320;lcd.height=small?320:480
  $('unit').textContent='NanoVNA-'+(small?'H':'H4')+(dual?' PT':'')
  $('bench').hidden=false;$('loading').hidden=true;layout()
  $('ch0').classList.remove('linked')
  if(mode==='cal'){
   modules[0]._begin_hf()
   document.querySelector('[data-part="10"]').hidden=small
   all('[data-part]').forEach(b=>b.setAttribute('aria-pressed',false))
  }else if(!dual)preset()
  refresh()
  $('radio').classList.add('boot')
 }catch(err){console.error(err);$('loading').hidden=false;$('loading').textContent='Não foi possível iniciar. Recarregue a página.'}
 finally{loading=false}
}
for(const b of all('[data-mode]'))b.onclick=()=>start(b.dataset.mode)
$('restart').onclick=()=>start(mode)
for(const el of [lcd,en,...all('[data-k]')]){
 let press
 el.oncontextmenu=e=>e.preventDefault()
 el.onpointerdown=e=>{
  if(!e.isPrimary)return
  el.setPointerCapture(e.pointerId)
  const r=el.getBoundingClientRect()
  press=[e.timeStamp,Math.floor((e.clientX-r.left)*lcd.width/r.width),Math.floor((e.clientY-r.top)*lcd.height/r.height)]
 }
 el.onpointercancel=()=>press=null
 if(el.dataset.k)el.onclick=e=>{if(!e.detail && !e.pointerType)send(+el.dataset.k,0,0,+(el.dataset.ms||0))}
 el.onpointerup=e=>{
  if(press&&e.isPrimary){send(+(el.dataset.k||1),press[1],press[2],+(el.dataset.ms||e.timeStamp-press[0]));press=null}
 }
}
addEventListener('keydown',e=>{
 if(e.target.matches('input,select,button'))return
 const k={ArrowUp:3,ArrowDown:4,Enter:2,Escape:2}[e.key]
 if(k){e.preventDefault();send(k,0,0,e.key==='Escape'?750:0)}
})
setInterval(()=>{if(!document.hidden)send()},350)
$('radio').onpointermove=e=>{
 if(reduced||e.pointerType!=='mouse'||mode==='compare')return
 const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width
 e.currentTarget.style.transform='rotateY('+(x-.5)*6+'deg)'
 e.currentTarget.style.setProperty('--shine',100*x+'%')
}
$('radio').onpointerleave=e=>e.currentTarget.style.transform=''
start(modes.includes(location.hash.slice(1))?location.hash.slice(1):'antenna')
