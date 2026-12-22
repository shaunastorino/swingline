import {names,metrics,mid} from './engine.mjs?v=7'
import {analyzeClub} from './club.mjs?v=7'

const bones=[[11,12],[11,23],[12,24],[23,24],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]
const colors=['#6bdfff','#ffcf5a']
const seconds=s=>s.toFixed(2)+' s'

// One slider interval per phase, regardless of recording speed.
function frameAt(side,phase){
 const k=Math.min(3,Math.floor(phase))
 const {frames,marks}=side.item
 const from=marks[k],to=marks[k+1]
 const time=frames[from].t+(phase-k)*(frames[to].t-frames[from].t)
 let i=from
 while(i<to&&frames[i+1].t<=time)i++
 if(i<to&&frames[i+1].t-time<time-frames[i].t)i++
 return {i,time,p:frames[i].p}
}

function paint(side,other,body,both,path,plane){
 const {canvas,item,club,frame}=side
 const ctx=canvas.getContext('2d')
 const u=Math.min(item.w,item.h)/400
 ctx.clearRect(0,0,item.w,item.h)
 ctx.lineCap='round'
 function line(a,b,color,width=2){
  ctx.beginPath()
  ctx.moveTo(a[0],a[1])
  ctx.lineTo(b[0],b[1])
  ctx.strokeStyle='#0b1c2099'
  ctx.lineWidth=(width+1.5)*u
  ctx.stroke()
  ctx.strokeStyle=color
  ctx.lineWidth=width*u
  ctx.stroke()
 }
 if(path){
  const [start,,top,impact]=item.marks
  for(let i=start+1;i<=impact;i++){
   const a=club.track[i-1],b=club.track[i]
   if(a&&b)line(a.head,b.head,i<=top?'#66dcff':'#ffd053',1.5)
  }
 }
 if(plane){
  const address=club.track[item.marks[0]],q=club.track[frame.i]
  if(address&&!club.face){
   const {head,grip}=address
   ctx.setLineDash([5*u,5*u])
   line(head,grip.map((v,i)=>v+2*(v-head[i])),'white',1.5)
   ctx.setLineDash([])
  }
  if(q)line(q.grip,q.head,'white',2.5)
 }
 if(body){
  for(const src of both?[other,side]:[side]){
   const p=src.frame.p
   if(!p)continue
   const scale=src===side?1:side.report.height/src.report.height
   const project=pt=>src===side?pt:[0,1].map(j=>side.origin[j]+(pt[j]-src.origin[j])*scale)
   for(const [a,b] of bones){
    if(p[a][2]>=.5&&p[b][2]>=.5)line(project(p[a]),project(p[b]),src.color)
   }
  }
 }
}

function measurements(table,sides,same){
 const [a,b]=sides
 table.innerHTML='<thead><tr><th scope="col">Measurement</th><th scope="col">A</th><th scope="col">B</th><th scope="col">A − B</th></tr></thead>'
 const tbody=table.createTBody()
 function add(label,values,unit,digits){
  const row=tbody.insertRow()
  const th=document.createElement('th')
  th.scope='row'
  th.textContent=label
  row.append(th)
  const shown=values.map(v=>Number.isFinite(v)?Number(v.toFixed(digits)):null)
  for(const n of shown)row.insertCell().textContent=n===null?'—':n.toFixed(digits)+unit
  const delta=shown.includes(null)?null:shown[0]-shown[1]
  row.insertCell().textContent=delta===null?'—':(delta>0?'+':'')+delta.toFixed(digits)+(unit==='%'?' pp':unit===':1'?'':unit)
 }
 add('Tempo',sides.map(s=>s.report.weak?null:s.report.tempo.back/s.report.tempo.down),':1',1)
 for(const [name,i,j] of [['Backswing',0,2],['Downswing',2,3]]){
  add(name,sides.map(({item,report,factor})=>report.weak?null:(item.frames[item.marks[j]].t-item.frames[item.marks[i]].t)/factor),' s',2)
 }
 if(!same)return
 for(const x of a.report.rows){
  const y=b.report.rows.find(r=>r.id===x.id)
  if(y)add(x.name,[x,y].map(r=>['Verify','Unavailable'].includes(r.status)?null:parseFloat(r.value)),x.unit,x.unit==='%'?1:0)
 }
 for(const x of a.club.rows){
  const y=b.club.rows.find(r=>r.title===x.title)
  if(y)add(x.title,[x,y].map((r,i)=>sides[i].report.weak||sides[i].club.track[r.i]?.quality==='estimated'?null:parseFloat(r.value)),'°',0)
 }
}

export function mountCompare(root,items){
 const clips=items.filter(s=>s.file instanceof Blob&&s.marks?.length===5&&s.frames?.[s.marks[0]]?.p&&s.frames?.[s.marks[2]]?.p&&s.marks.every((m,i)=>
  s.frames?.[m]&&(!i||s.frames[m].t>s.frames[s.marks[i-1]].t)))
 root.replaceChildren()
 if(clips.length<2){
  const p=document.createElement('p')
  p.textContent='Save two analyzed videos to compare them. For the clearest match, use the same club and camera angle.'
  root.append(p)
  return ()=>root.replaceChildren()
 }
 root.innerHTML=`<div class="cmp">
 <div class="cmp-pair">${['A','B'].map(letter=>`<section class="cmp-side">
 <label><b>${letter}</b><select aria-label="Swing ${letter}"></select></label>
 <div class="cmp-stage"><video muted playsinline preload="auto" aria-label="Swing ${letter} video"></video><canvas aria-hidden="true"></canvas></div>
 <div class="cmp-caption"><span></span><output></output></div></section>`).join('')}</div>
 <div class="cmp-controls"><button class="primary">Play</button><input aria-label="Shared swing phase" type="range" min="0" max="4" step=".001" value="2"></div>
 <div class="cmp-marks">${names.map(n=>'<button>'+n+'</button>').join('')}</div>
 <div class="cmp-options"><label><input type="checkbox" checked>Skeletons</label><label><input type="checkbox">Align both</label><label><input type="checkbox">Club paths</label><label><input type="checkbox" checked>Shaft</label><button>Use personal best for B</button></div>
 <p class="cmp-note"></p><p class="cmp-error" role="alert"></p>
 <table aria-label="Swing measurement comparison"></table>
 <p>Movement values show magnitude. Differences use percentage points (pp) for percentages. A dash means the reading is unavailable or uncertain.</p></div>`
 const get=selector=>root.querySelector(selector)
 const play=get('.cmp-controls button'),slider=get('input[type=range]')
 const markers=[...root.querySelectorAll('.cmp-marks button')]
 const [body,both,path,plane]=root.querySelectorAll('.cmp-options input')
 const best=get('.cmp-options button')
 const sides=[...root.querySelectorAll('.cmp-side')].map((el,index)=>{
  const select=el.querySelector('select')
  clips.forEach((s,i)=>select.add(new Option((s.best?'Best · ':'')+(s.file.name||'Swing '+(i+1))+' · '+s.club+' · '+s.view+' · '+new Date(s.key).toLocaleDateString(),String(i))))
  return {select,color:colors[index],video:el.querySelector('video'),canvas:el.querySelector('canvas'),caption:el.querySelector('span'),clock:el.querySelector('output')}
 })
 const [a,b]=sides
 const bestIndex=clips.findIndex(s=>s.best)
 a.select.selectedIndex=bestIndex===0?1:0
 b.select.selectedIndex=bestIndex<0?1:bestIndex
 best.hidden=bestIndex<0
 let raf=0,last=0
 function pause(){
  cancelAnimationFrame(raf)
  raf=0
  play.textContent='Play'
 }
 function draw(){
  const phase=Number(slider.value),k=Math.floor(phase)
  slider.setAttribute('aria-valuetext',phase===k?names[k]:names[k]+' to '+names[k+1])
  markers.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===phase)))
  for(const s of sides){
   s.frame=frameAt(s,phase)
   s.clock.textContent=seconds((s.frame.time-(s.item.start??0))/s.factor)
   if(s.video.readyState&&Math.abs(s.video.currentTime-s.frame.time)>.0005)s.video.currentTime=s.frame.time
  }
  for(const s of sides)paint(s,s===a?b:a,body.checked,both.checked,path.checked,plane.checked)
 }
 function tick(now){
  // Wait for both decoders so a slow seek cannot skip the downswing.
  if(sides.every(s=>s.video.readyState>=2&&!s.video.seeking)){
   slider.value=Number(slider.value)+Math.min(60,now-last)/1000
   draw()
  }
  last=now
  if(Number(slider.value)>=4)pause()
  else raf=requestAnimationFrame(tick)
 }
 function release(s){
  s.video.onloadedmetadata=s.video.onerror=null
  s.video.removeAttribute('src')
  s.video.load()
  if(s.url)URL.revokeObjectURL(s.url)
 }
 function load(){
  pause()
  get('.cmp-error').textContent=''
  for(const s of sides){
   const item=clips[s.select.selectedIndex]
   if(s.item===item&&!s.video.error)continue
   release(s)
   s.item=item
   s.factor=item.speedFactor>0?item.speedFactor:1
   s.report=metrics(item)
   s.club=analyzeClub(item)
   s.origin=mid(item.frames[item.marks[0]].p,23,24)
   s.canvas.width=item.w
   s.canvas.height=item.h
   s.caption.textContent=item.club+' · '+item.view+(s.factor===1?'':' · '+s.factor+'× slow-mo')
   s.video.onloadedmetadata=draw
   s.video.onerror=()=>{pause();play.disabled=true;get('.cmp-error').textContent='Could not load a video. Choose another saved clip.'}
   s.url=URL.createObjectURL(item.file)
   s.video.src=s.url
  }
  play.disabled=false
  const same=a.item.view===b.item.view
  both.disabled=!same||sides.some(s=>!s.report.height||s.report.camera?.unreliable)
  if(both.disabled)both.checked=false
  get('.cmp-note').textContent='Playback matches phases, one second per interval. Times below the videos use your speed settings. '+
   (!same?'Different camera angles. Only timing is compared.':both.disabled?'Alignment needs a fixed camera and a clear view of your head and feet.':
    'Align both scales the skeletons to setup height and matches the hips at address. Use the same camera position and direction.')+
   ' Paths use blue for backswing and gold for downswing.'+
   (sides.some(s=>s.report.weak)?' Check camera framing and phase markers. Some readings are hidden.':'')
  measurements(get('table'),sides,same)
  draw()
 }
 for(const s of sides)s.select.onchange=()=>{
  const other=s===a?b:a
  if(s.select.value===other.select.value)other.select.selectedIndex=clips.indexOf(s.item)
  load()
 }
 best.onclick=()=>{b.select.selectedIndex=bestIndex;b.select.onchange()}
 markers.forEach((btn,i)=>btn.onclick=()=>{pause();slider.value=i;draw()})
 slider.oninput=()=>{pause();draw()}
 for(const input of [body,both,path,plane])input.onchange=()=>{
  if(input===both&&both.checked)body.checked=true
  if(!body.checked)both.checked=false
  draw()
 }
 play.onclick=()=>{
  if(raf)return pause()
  if(Number(slider.value)===4){slider.value=0;draw()}
  play.textContent='Pause'
  last=performance.now()
  raf=requestAnimationFrame(tick)
 }
 load()
 return ()=>{pause();sides.forEach(release);root.replaceChildren()}
}
