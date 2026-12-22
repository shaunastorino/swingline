import {detect,luminance,analyzeClub,filterTrack,inclination,hinge} from './club.mjs?v=7'
import {geometry,inspect} from './impact.mjs?v=7'
import {seconds,realFrames,factor} from './timing.mjs?v=7'
import {mountCompare} from './compare.mjs?v=7'
import {renderHistory} from './history.mjs?v=7'
import {cameraCheck,coaching,findPhases,metrics,swingChecks,observations,names,hand,mid,good} from './engine.mjs?v=7'
import {icon} from './icons.mjs'
const $=id=>document.getElementById(id), on=(id,fn)=>$(id).onclick=fn, show=(id,visible=true)=>$(id).hidden=!visible, txt=(id,s)=>$(id).textContent=s
const v=$('movie'),src=$('source'),canvas=$('overlay'),c=canvas.getContext('2d'),dial=$('importer')
const sampleUrl=v.canPlayType('video/mp4; codecs="avc1.42E01E"')?'sample.mp4':'sample.webm'
let data, currentUrl, file, previewUrl, job=0, timer, savedKey, drawId, sample, preparing=false
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
function toast(s){txt('toast',s);show('toast');clearTimeout(timer);timer=setTimeout(()=>show('toast',false),4400)}
function popup(title,html){v.pause();txt('popTitle',title);$('content').innerHTML=html;$('popup').showModal()}
document.querySelectorAll('.close').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close())
on('help',()=>popup('Filming guide','<p><b>Face-on</b><br>Place the phone at hand height, facing your chest and perpendicular to the target line. Use this view to check lateral sway.</p><p><b>Down the line</b><br>Position the phone behind your hands, pointing parallel to the target line. Use this view for posture and hip depth.</p><p><b>Capture one full swing</b><br>Keep your feet, head, hands and club in view. Use a stable camera, good light and a clear background. Include a short pause before takeaway and hold your finish.</p><p>For a slow-motion export, enter the slowdown when you upload. A 120 fps recording exported at 30 fps uses 4×. A high-frame-rate file playing in real time uses 1×. Mixed-speed clips need a constant-speed export. H.264 MP4 works best.</p>'))
on('info',()=>popup('Reading your swing',`
 <p><b>Tempo</b><br>Address to top divided by top to estimated impact. The green section is the backswing. The thin mark shows a 3:1 split, a <a href="https://www8.garmin.com/manuals/webhelp/truswing/EN-GB/GUID-CC3A61DE-E455-4192-9DA6-C8B0B4EC4A07.html" target="_blank" rel="noopener">full-swing reference</a>. Durations use the slowdown you entered. The playback menu only changes how you watch.</p>
 <p><b>In range and Review</b><br>Swingline uses broad practice guides of 2.35–3.8 for tempo, up to 6% of setup height for head or hip movement at the marked positions, and up to 10° for forward tilt change. These are prompts to inspect the video. They are not tour averages or scores.</p>
 <p><b>Reference</b><br>Compare these readings with your best strikes from the same camera position and club. There is no fixed target. Left and right refer to the screen. Down the line, the direction toward the ball is estimated from your wrists at address.</p>
 <p><b>Swing checks</b><br>For face-on clips, set the target to the side of the screen where the ball should travel. Body checks compare two samples at address with two at the top or impact. Hip movement uses your ankle midpoint as a reference. Percentages use the distance from your nose to your ankles at setup. The checks use practice thresholds and cannot measure foot pressure or diagnose a fault. A camera that moves or sits off the target line can mislead them.</p>
 <p><b>Reading the traces</b><br>Each line tracks one change over its own time interval and scale. The dashed line is the starting position. The dot marks the end. An upward trace means rightward, higher or greater tilt. Values use a three-sample median where possible.</p>
 <p><b>Verify</b><br>Gaps, unclear landmarks or too few downswing samples can distort the result. A marked ball lets us check for a lasting change near the wrist estimate. Confidence describes the visual evidence, not an exact contact time. The scan checks a full-resolution crop up to 240 times per second of playback. Fast motion can fall between frames. Use Edit markers to correct it. Body rotation, camera movement and occlusion affect 2D estimates. The camera cannot measure foot pressure, ball flight or clubface angle.</p>`))
on('about',()=>popup('About Swingline','<p>Video frames are processed in this browser with <a href="vendor/LICENSE.txt">MediaPipe Pose Landmarker Lite</a>. Swingline estimates swing positions from your wrist path and optional ball mark, then applies simple coaching rules. These are practice suggestions, not a professional assessment.</p><p>The app does not measure ball flight, club speed or precise face angle. Verify the key frames before comparing swings.</p><p>Save swing stores a copy of the original video and analysis only in this browser. Use Saved swings to delete copies.</p><p>Sample video by <a href="https://www.pexels.com/video/5200681/" target="_blank" rel="noopener">Luke Yanko on Pexels</a>, cropped and trimmed. Sample markers and club positions were reviewed by hand. For automatic tracking, use Upload swing and try the sample video. Place the camera on a fixed support and keep the entire club in frame. <a href="vendor/font-license.txt">DM Sans</a>.</p>'))
let closedForPrint=[]
window.addEventListener('beforeprint',()=>{
 v.pause()
 closedForPrint=[...document.querySelectorAll('aside details:not([open]), #clubReport:not([open]), #clubRows details:not([open])')]
 closedForPrint.forEach(el=>el.open=true)
})
window.addEventListener('afterprint',()=>closedForPrint.forEach(el=>el.open=false))
on('print',()=>window.print())
function wait(el,event,ms=15000){
 return new Promise((resolve,reject)=>{
  const ok=()=>finish(true),bad=()=>finish(false),t=setTimeout(bad,ms)
  function finish(yes){clearTimeout(t);el.removeEventListener(event,ok);el.removeEventListener('error',bad);if(yes)resolve();else reject(Error('Could not decode the video. Try exporting it as H.264 MP4 and loading it again.'))}
  el.addEventListener(event,ok);el.addEventListener('error',bad)
 })
}
async function load(el,url){const p=wait(el,'loadeddata',30000);el.src=url;el.load();await p}
async function seek(el,t){if(Math.abs(el.currentTime-t)<.0001&&!el.seeking&&el.readyState>=2)return;const p=wait(el,'seeked');el.currentTime=t;await p}
function nearest(t){
 const f=data.frames;let a=0,b=f.length-1
 while(a<b){const m=(a+b)>>1;if(f[m].t<t)a=m+1;else b=m}
 return a>0&&t-f[a-1].t<f[a].t-t?a-1:a
}
const at=i=>data.frames[i].t
function draw(){
 if(!data||preparing)return
 const {frames,marks,w,h,start,end}=data
 const t=clamp(v.currentTime,start,end),i=nearest(t),p=frames[i].p
 $('time').value=t;$('time').style.setProperty('--at',100*(t-start)/(end-start)+'%')
 txt('now',seconds(data,t))
 const current=marks.reduce((r,m,j)=>Math.abs(at(m)-t)<Math.abs(at(marks[r])-t)?j:r,0)
 const phases=['Address','Takeaway','Top of backswing','Impact estimate','Finish']
 if(data.notes){
  txt('frameName',phases[current]);txt('frameTime',seconds(data,at(marks[current]))+' s')
  txt('frameNote',data.notes[current])
 }
 txt('phase',Math.abs(at(marks[current])-t)<.046?phases[current]:t<at(marks[0])?'Setup':t<at(marks[2])?'Backswing':t<at(marks[3])?'Downswing':'Follow-through')
 Array.from($('thumbs').children).forEach((el,j)=>el.setAttribute('aria-pressed',String(j===current)))
 c.clearRect(0,0,canvas.width,canvas.height)
 const u=Math.min(w,h)/410
 if(data.ball && Math.abs(t-at(marks[3]))<.32){
  c.beginPath()
  c.arc(data.ball.x*w,data.ball.y*h,9*u,0,Math.PI*2)
  c.lineWidth=1.7*u;c.strokeStyle='#ffdc6d';c.stroke()
 }
 c.lineJoin=c.lineCap='round';c.shadowColor='#00100899';c.shadowBlur=3*u
 const lines=(path,color,width)=>{
  c.strokeStyle=color;c.lineWidth=width*u;c.beginPath()
  path.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
 }
 const dot=(pt,r,color)=>{c.beginPath();c.arc(pt[0],pt[1],r*u,0,Math.PI*2);c.fillStyle=color;c.fill()}
 if($('guide').checked){
  const base=frames[marks[0]].p,hip=mid(base,23,24),chest=mid(base,11,12)
  c.setLineDash([6*u,5*u])
  for(const [x,y] of [base[0],hip]){
   lines([[0,y],[w,y]],'#8dd7ff',1.4);lines([[x,0],[x,h]],'#8dd7ff',1.4)
  }
  lines([hip,chest],'#8dd7ff',2)
  lines([[0,hand(base)[1]],[w,hand(base)[1]]],'#ffdc6d',1.4)
  c.setLineDash([])
 }
 if($('pose').checked&&good(p)){
  const pairs=[[11,12],[12,24],[23,24],[11,23],[11,13],[13,15],[12,14],[14,16],[23,25],[25,27],[24,26],[26,28]]
  for(const [a,b] of pairs)if(Math.min(p[a][2],p[b][2])>.25)lines([p[a],p[b]],'#eafff7ed',1.85)
  for(const k of [0,11,12,13,14,15,16,23,24,25,26,27,28])if(p[k][2]>.25){dot(p[k],3.6,'#09221c');dot(p[k],2.6,'#fff1af')}
 }
 if(!clubReport)return
 const {track,face,elbow}=clubReport
 const [a,,top,hit,finish]=marks
 const q=track[i]
 const blue='#66dcff',gold='#ffd053'
 function path(from,to,color,get){
  let last
  for(let j=from;j<=to;j++){
   const pt=get(j)
   if(pt&&last){
    lines([last,pt],'#071c2266',3.7)
    lines([last,pt],color,1.9)
   }
   if(pt&&!last)dot(pt,2.3,color)
   last=pt
  }
 }
 for(const [from,to,color] of [[a,top,blue],[top,hit,gold]]){
  if($('trail').checked){
   c.setLineDash([4*u,4*u])
   path(from,to,color,j=>good(frames[j].p)?hand(frames[j].p):null)
   c.setLineDash([])
  }
  if($('headPath').checked)path(from,to,color,j=>track[j]?.head)
 }
 if($('shaft').checked){
  if(!face&&track[a]){
   const {grip,head}=track[a]
   c.setLineDash([6*u,4*u])
   lines([head,grip.map((v,k)=>v+2*(v-head[k]))],'#fff',1.5)
   c.setLineDash([])
  }
  if(q){
   const color=i<=top?blue:i<=hit?gold:'#fff'
   lines([q.grip,q.head],'#0b262c',4)
   lines([q.grip,q.head],color,2)
   dot(q.grip,3,'white');dot(q.head,5,'#0b262c');dot(q.head,3.5,color)
  }
 }
 const lag=q&&face?hinge(p,q,elbow):null
 txt('currentClub',q?'Shaft '+Math.round(inclination(q))+'° from horizontal'+
  (lag==null?'':' · Hinge '+Math.round(lag)+'°')+' · '+
  (q.quality==='manual'?'Manually marked':q.quality==='reviewed'?'Reviewed sample':q.quality==='estimated'?'Head uncertain':'Estimated'):
  i<a||i>finish?'Select a frame between address and finish.':'Shaft unclear here. Mark the grip and head with Edit club.')
 $('editClub').disabled=i<a||i>finish
}
function go(t){v.pause();v.currentTime=clamp(t,data.start,data.end);draw()}
function focusPlayer(){
 $('time').focus({preventScroll:true})
 $('screen').scrollIntoView({block:'nearest'})
}
function step(n){go(at(clamp(nearest(v.currentTime)+n,0,data.frames.length-1)))}
function loop(){
 draw()
 if(v.currentTime>=data.end-.008){v.pause();v.currentTime=data.end;return}
 if(!v.paused)drawId=requestAnimationFrame(loop)
}
function play(){
 if(!data||preparing)return
 if(!v.paused){v.pause();return}
 if(v.currentTime>=data.end-.04)v.currentTime=data.start
 v.play().catch(()=>toast('Press play to resume.'))
}
v.onplay=()=>{$('play').innerHTML=icon('pause');$('play').ariaLabel='Pause';loop()}
v.onpause=()=>{cancelAnimationFrame(drawId);$('play').innerHTML=icon('play');$('play').ariaLabel='Play';draw()}
v.onseeked=draw
on('play',play);on('movie',play);on('prev',()=>step(-1));on('next',()=>step(1))
$('speed').onchange=()=>v.playbackRate=+$('speed').value
$('time').oninput=e=>go(+e.target.value)
for(const id of ['trail','pose','guide','shaft','headPath'])$(id).onchange=draw
on('full',async()=>{
 const el=$('screen')
 if(document.fullscreenElement)return document.exitFullscreen()
 try{await el.requestFullscreen()}catch{el.classList.toggle('expanded');resize()}
})
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){$('screen').classList.remove('expanded');resize()}
 if(!data||$('workspace').hidden||document.querySelector('dialog[open]')||e.target.matches('button,input,select,summary'))return
 if(['ArrowRight','ArrowLeft',' '].includes(e.key)){e.preventDefault();if(e.key===' ')play();else step(e.key==='ArrowLeft'?-1:1)}
})
function trace(series){
 if(!series.length)return '<span></span>'
 const extent=Math.max(.5,...series.map(Math.abs))
 const y=n=>(13-n/extent*10).toFixed(2)
 let d=''
 series.forEach((n,i)=>{
  if(n!=null)d+=(series[i-1]==null?'M':'L')+(i*68/(series.length-1)+2).toFixed(2)+' '+y(n)
 })
 return `<svg aria-hidden="true" class="trace" viewBox="0 0 74 26" fill="none">
  <path stroke="currentColor" opacity=".4" stroke-dasharray="2 3" d="M0 13H74"/>
  <path stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" d="${d}"/>
  <circle cx="70" cy="${y(series.at(-1))}" r="2.7" fill="currentColor"/></svg>`
}
function tone(status){
 return status==='In range'?'ok':status==='Reference'?'neutral':'review'
}
let clubReport,editIndex,points=[]
function renderPlan(cues){
 const plan=$('plan')
 plan.replaceChildren()
 for(const [rank,cue] of cues.entries()){
  const group=document.createElement('details')
  group.open=rank===0
  group.innerHTML='<summary><span></span>'+icon('down')+'</summary><small></small>'
  group.querySelector('span').textContent=(cues.length>1?(rank+1)+'. ':'')+cue.title
  group.querySelector('small').textContent=cue.severity+' priority · '+cue.confidence+' confidence'
  for(const [label,value] of [['',cue.why],['What to check',cue.cause],['Possible ball flight',cue.flight],['Drill',cue.drill],['Goal',cue.goal]]){
   if(!value)continue
   const p=document.createElement('p')
   if(label){
    const b=document.createElement('b')
    b.textContent=label
    p.append(b,' ')
   }
   p.append(value)
   group.append(p)
  }
  const jump=document.createElement('div')
  jump.className='jump'
  for(const i of new Set([cue.from,cue.to])){
   if(!Number.isInteger(i)||!data.frames[i])continue
   const btn=document.createElement('button')
   const j=data.marks.indexOf(i)
   btn.textContent=(names[j]||'Frame')+' · '+seconds(data,at(i))+' s'
   btn.onclick=()=>{
    if(j>=0)$('marker').selectedIndex=j
    $('pose').checked=$('guide').checked=$('shaft').checked=true
    go(at(i));focusPlayer()
   }
   jump.append(btn)
  }
  if(jump.childElementCount)group.append(jump)
  plan.append(group)
 }
}
function renderChecks(checks){
 const flagged=checks.filter(row=>row.flag)
 const usable=checks.filter(row=>row.usable).length
 txt('checkCount',usable?flagged.length+' to review':'Check tracking')
 txt('checkNote',!checks.length?'Check your markers and keep your head and feet in view. The tracking is too uncertain for swing checks.':
  !usable?'Open the checks below to see which frames need attention.':
  (flagged.length?'Compare the highlighted frames before changing your swing.':'No clear flags in the checks we could assess.')+
  ' '+usable+' of '+checks.length+' checks available. These are 2D estimates.')
 $('flags').replaceChildren()
 $('otherList').replaceChildren()
 show('otherChecks',checks.length>flagged.length)
 txt('otherLabel',flagged.length?'Other checks':'View checks')
 for(const row of checks){
  const el=document.createElement('details')
  el.className='check'
  el.open=false
  el.innerHTML='<summary><span></span><small></small>'+icon('down')+'</summary><p></p>'
  el.querySelector('span').textContent=row.title
  el.querySelector('small').textContent=!row.usable?'Unclear':row.flag?'Possible':'No flag'
  el.querySelector('p').textContent=row.evidence
  if(row.usable){
   const jump=document.createElement('div')
   jump.className='jump'
   for(const [label,i] of [[row.first,row.from],[row.last,row.to]]){
    const btn=document.createElement('button')
    btn.textContent=label+' · '+seconds(data,at(i))+' s'
    btn.setAttribute('aria-label','Show '+label+' for '+row.title)
    btn.onclick=()=>{
     $(row.club?'shaft':'guide').checked=true
     $(row.club?'headPath':'pose').checked=true
     const j=data.marks.indexOf(i)
     if(j>=0)$('marker').selectedIndex=j
     go(at(i))
     focusPlayer()
    }
    jump.append(btn)
   }
   el.append(jump)
  }

  $(row.flag?'flags':'otherList').append(el)
 }
}
function renderClub(report=metrics(data)){
 clubReport=analyzeClub(data)
 const {count,total,rows,insight,face,flag,track}=clubReport
 txt('coverage',count+' of '+total+' frames')
 show('targetField',face)
 $('target').value=data.target||'right'
 $('clubRows').replaceChildren()
 for(const {title,i,value,note} of rows){
  const el=document.createElement('details')
  el.innerHTML='<summary><span></span><strong></strong>'+icon('down')+'</summary><p></p>'
  el.querySelector('span').textContent=title
  el.querySelector('strong').textContent=value
  const quality=track[i]?.quality
  const reliability=value==='—'?'Unavailable':report.weak||quality==='estimated'?'Low confidence':
   quality==='manual'?'Manually marked':quality==='reviewed'?'Reviewed sample':'Estimated'
  el.querySelector('p').textContent=reliability+' · '+note
  if(i!=null){
   const btn=document.createElement('button')
   btn.className='plain'
   btn.textContent='View frame · '+seconds(data,at(i),3)+' s'
   btn.onclick=()=>{go(at(i));$('shaft').checked=true;draw();focusPlayer()}
   el.append(btn)
  }else el.querySelector('p').textContent+=' Mark a frame when the hands are halfway between address and the top.'
  $('clubRows').append(el)
 }
 const checks=swingChecks(data,report,clubReport)
 renderChecks(checks)
 renderPlan(coaching(data,report,checks))
 const uncertain=report.weak||!report.height||(flag&&!checks.some(row=>row.club&&row.usable))
 txt('clubInsight',uncertain?'Check the framing, timing and shaft markers before evaluating the club.':count?insight:'No reliable shaft lines found. Mark frames by hand or analyze the clip again with the club in view.')
 $('clubInsight').classList.toggle('warning',flag&&!uncertain)
}
$('target').onchange=()=>{data.target=$('target').value;renderClub();draw()}
const still=$('clubStill')
function paintClub(){
 const ctx=still.getContext('2d')
 ctx.drawImage(v,0,0,still.width,still.height)
 ctx.lineWidth=Math.max(2,still.width/330)
 ctx.strokeStyle='#ffda53';ctx.shadowColor='#000';ctx.shadowBlur=3
 if(points.length===2){
  ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.stroke()
 }
 for(const pt of points){ctx.beginPath();ctx.arc(...pt,ctx.lineWidth*3,0,2*Math.PI);ctx.stroke()}
 txt('clubPrompt',['Tap the grip between the hands.','Now tap where the shaft meets the clubhead.','Check the line. Tap again to start over or apply to this frame.'][points.length])
 $('clubApply').disabled=points.length!==2
}
on('editClub',async()=>{
 v.pause()
 const item=data
 editIndex=nearest(v.currentTime)
 try{await seek(v,at(editIndex))}catch(e){return toast(e.message)}
 if(item!==data||$('clubEditor').open)return
 still.width=data.w;still.height=data.h
 points=[];paintClub();$('clubEditor').showModal()
})
on('clubStill',e=>{
 const rect=still.getBoundingClientRect()
 if(points.length===2)points=[]
 const point=[(e.clientX-rect.left)*data.w/rect.width,(e.clientY-rect.top)*data.h/rect.height]
 if(points.length&&Math.hypot(point[0]-points[0][0],point[1]-points[0][1])<8)return txt('clubPrompt','Choose a clubhead farther from the grip.')
 points.push(point);paintClub()
})
function correctClub(value){
 data.corrections??={}
 if(value===undefined)delete data.corrections[editIndex]
 else data.corrections[editIndex]=value
 $('clubEditor').close();renderClub();draw()
 if(data.file)toast('Club updated. Save the swing to keep your edits.')
}
on('clubUndo',()=>correctClub(undefined))
on('clubHide',()=>correctClub(null))
on('clubApply',()=>correctClub({grip:points[0],head:points[1],quality:'manual'}))

function reviewImpact(){
 const {impact,demo,marks,original,start}=data
 const manual=marks[3]!==original[3]
 const ball=impact?.method==='ball'&&!manual
 const label=manual?'Manual':demo?'Reviewed sample':ball?'Ball departure':'Wrist estimate'
 const timing=seconds(data,at(marks[3]),3)+' s'
 txt('impactTitle','Impact · '+timing)
 txt('impactNote',label+(manual||demo?'': ' · '+(impact?.confidence||'Low')+' confidence')+'. '+
  (manual?'You set this marker. Reset restores the original estimate.':
   demo?'Try the sample from Upload swing to run ball detection.':
   (impact?.reason||'No ball was marked. Check the contact frame.')+
   (ball?' Contact likely occurred between these frames.':' Use Edit markers to adjust impact.')))
 show('pairShots',ball)
 if(ball){
  for(const [key,t] of [['before',impact.previous],['after',impact.t]]){
   const btn=$(key)
   btn.querySelector('img').src=impact[key]
   btn.querySelector('span').textContent=(key==='before'?'Before':'Departure')+' · '+seconds(data,t,3)+' s'
   btn.onclick=()=>{go(t);focusPlayer()}
  }
 }
}
on('jumpImpact',()=>{$('marker').selectedIndex=3;go(at(data.marks[3]));focusPlayer()})
function numbers(){
 reviewImpact()
 const report=metrics(data), {tempo,rows,positive,camera}=report
 txt('recordLabel','Recording settings · '+(data.handedness==='right'?'Right-handed':data.handedness==='left'?'Left-handed':'Auto hand')+' · '+(data.speedFactor>1?data.speedFactor+'× slowdown':'Real time'))
 txt('viewHint',camera.suggested?'Detected view · '+camera.suggested:'Use the filming guide to check your camera angle.')
 txt('cameraNote',camera.warning)
 show('cameraNote',!!camera.warning)
 txt('angle',data.view)
 renderClub(report)
 data.notes=observations(data,report)
 const {back,down}=tempo
 $('numbers').innerHTML=`
  <div class="tempo"><strong>${tempo.value}</strong><span class="${tone(tempo.status)}">${tempo.status}</span></div>
  <div class="bar"><i style="flex:${back}"></i><i style="flex:${down}"></i></div>
  <div class="timepair"><span>Backswing <b>${(back/factor(data.speedFactor)).toFixed(2)} s</b></span><span>Downswing <b>${(down/factor(data.speedFactor)).toFixed(2)} s</b></span></div>
  <p>${tempo.text}</p><small>${tempo.confidence} timing confidence</small>`
 txt('rangeNote',report.weak?'Check markers':'2D estimates')
 $('readings').replaceChildren()
 for(const row of rows){
  const el=document.createElement('details')
  const label=i=>row.id==='path'?(i===row.from?'Backswing':'Downswing'):names[data.marks.indexOf(i)]
  const range=row.limit?'Practice guide: up to '+row.limit+row.unit+' change.':'Use a clean strike with the same club as your baseline.'
  el.className='reading '+tone(row.status)
  el.innerHTML=`<summary><span>${row.name}</span>${trace(row.series)}<strong>${row.value}</strong><span class="status">${row.status}</span>${icon('down')}</summary>
   <div class="explain"><small>Confidence · ${row.confidence}</small><p>${row.detail}</p>
   <small>${row.status==='Reference'||row.status==='In range'||row.status==='Review'?range:'Check tracking before comparing swings.'}</small>
   <div class="jump"><button type="button">${label(row.from)}</button><span>→</span><button type="button">${label(row.to)}</button></div></div>`
  el.querySelectorAll('button').forEach((button,j)=>{
   const frame=j?row.to:row.from
   button.setAttribute('aria-label','Show '+label(frame)+' for '+row.name)
   button.onclick=()=>{
    if(data.marks.includes(frame))$('marker').selectedIndex=data.marks.indexOf(frame)
    $('guide').checked=true
    go(at(frame))
    focusPlayer()
   }
  })
  $('readings').append(el)
 }
 txt('positive',positive||'');show('positive',Boolean(positive)&&!report.weak)
}
async function makeThumbs(){
 const local=data,btns=[]
 $('thumbs').replaceChildren()
 const clip=document.createElement('video');clip.muted=true;clip.playsInline=true;clip.preload='auto'
 const cv=document.createElement('canvas');cv.width=300;cv.height=182
 names.forEach((name,j)=>{
  const b=document.createElement('button');b.className='thumb';const im=document.createElement('img');im.alt='';im.src=local.thumbs?.[j]||'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
  const stamp=document.createElement('small');stamp.textContent=seconds(local,at(local.marks[j]))+' s';b.append(im,name,stamp);b.onclick=()=>{go(at(data.marks[j]));$('marker').selectedIndex=j}
  $('thumbs').append(b);btns.push(im)
 })
 draw()
 if(local.thumbs?.length===5)return
 try{
  await load(clip,v.src)
  const thumbs=[]
  for(let j=0;j<5;j++){
   if(local!==data)return
   const m=local.marks[j]
   await seek(clip,local.frames[m].t+.0005)
   const ctx=cv.getContext('2d'),W=clip.videoWidth,H=clip.videoHeight
   ctx.fillStyle='#0b1011';ctx.fillRect(0,0,300,182)
   const scale=Math.min(300/W,182/H)
   ctx.drawImage(clip,(300-W*scale)/2,(182-H*scale)/2,W*scale,H*scale)
   btns[j].src=cv.toDataURL('image/jpeg',.84);thumbs.push(btns[j].src)
  }
  local.thumbs=thumbs
 }catch{}finally{clip.removeAttribute('src');clip.load()}
}
function resize(){
 const el=$('screen')
 if(!data||!el.clientWidth)return
 const fullscreen=document.fullscreenElement||el.classList.contains('expanded')
 el.style.height=fullscreen?'100dvh':(el.clientWidth/clamp(data.w/data.h,matchMedia('(max-width:580px)').matches ? .7 : .98,1.96)+(matchMedia('(max-width:580px)').matches?52:30))+'px'
}
window.addEventListener('resize',resize)
document.addEventListener('fullscreenchange',resize)
const pages={analyzer:'workspace',compare:'comparison',history:'progressView',library:'saved'}
let stopCompare,pageVersion=0
function navigate(page){
 pageVersion++
 v.pause()
 stopCompare?.();stopCompare=null
 $('comparisonBody').replaceChildren()
 $('historyBody').replaceChildren()
 $('list').replaceChildren()
 for(const [key,id] of Object.entries(pages)){
  show(id,key===page)
  $(key).classList.toggle('active',key===page)
  if(key===page)$(key).setAttribute('aria-current','page')
  else $(key).removeAttribute('aria-current')
 }
 window.scrollTo(0,0)
 return pageVersion
}
function workspace(){navigate('analyzer');resize()}
on('analyzer',workspace)
on('historyAdd',promptUpload)
on('compareAdd',promptUpload)
function review(item){openSwing(item).catch(e=>toast(e.message))}
async function toggleBest(item){
 const best=!item.best
 try{
  await db('put',{...item,best})
  if(data?.key===item.key)data.best=best
  if(!$('progressView').hidden)dashboard('history',true)
  else if(!$('saved').hidden)library()
 }catch{toast('Could not update your personal best.')}
}
async function dashboard(page,refresh=false){
 const version=refresh?++pageVersion:navigate(page)
 const root=$(page==='history'?'historyBody':'comparisonBody')
 if(!refresh)root.textContent='Loading saved swings…'
 try{
  const items=(await db('getAll')).reverse()
  if(version!==pageVersion)return
  if(!refresh)root.replaceChildren()
  if(page==='history')renderHistory(root,items,toggleBest,review)
  else if(items.length<2){
   root.innerHTML='<section class="panel"><h2>Compare two saved swings</h2><p>Upload a swing, analyze it and choose Save swing. Repeat with a second clip, ideally using the same camera angle and club.</p></section>'
  }else stopCompare=mountCompare(root,items)
 }catch(e){
  console.error(e)
  if(version===pageVersion)root.textContent='Could not load saved swings. Check browser storage and try again.'
 }
}
on('history',()=>dashboard('history'))
on('compare',()=>dashboard('compare'))
async function openSwing(item){
 v.pause();preparing=true
 const url=item.file?URL.createObjectURL(item.file):sampleUrl
 try{await load(v,url);await seek(v,item.frames[item.marks[2]].t+.001)}
 catch(e){if(item.file)URL.revokeObjectURL(url);throw e}finally{preparing=false}
 if(currentUrl)URL.revokeObjectURL(currentUrl)
 currentUrl=item.file?url:null
 data=item;savedKey=item.key
 $('otherChecks').open=false
 $('reviewHand').value=item.handedness||'auto'
 $('reviewView').value=item.view
 $('recording').open=false
 workspace();show('editor',false);show('sample',!item.demo);show('save',!item.demo)
 $('save').innerHTML=icon('save')+(item.key?'Update swing':'Save swing')
 txt('tag',item.demo?'Sample swing':item.key?'Saved swing':'Your swing')
 txt('club',data.club);txt('angle',data.view)
 txt('total',seconds(item,item.end));txt('duration',$('total').textContent+' s')
 canvas.width=item.w*2;canvas.height=item.h*2;c.setTransform(2,0,0,2,0,0)
 $('screen').style.aspectRatio=String(clamp(item.w/item.h, .98,1.96))
 resize()
 v.playbackRate=+$('speed').value
 $('time').min=item.start;$('time').max=item.end
 $('marker').selectedIndex=2
 numbers();makeThumbs();window.scrollTo(0,0)
}
names.forEach(name=>$('marker').add(new Option(name,name)))
on('edit',()=>{show('editor',$('editor').hidden);if(!$('editor').hidden){v.pause();$('editor').scrollIntoView({block:'nearest',behavior:'smooth'})}})
$('marker').onchange=()=>go(at(data.marks[$('marker').selectedIndex]))
on('set',()=>{
 const j=$('marker').selectedIndex,i=nearest(v.currentTime)
 if(i<=data.marks[j-1]||i>=data.marks[j+1])return toast('Keep the marker between its neighbors.')
 if(!good(data.frames[i].p))return toast('Tracking is unclear here. Try a nearby frame.')
 data.marks[j]=i;data.thumbs=null;numbers();makeThumbs();toast(names[j]+' updated.')
})
on('reset',()=>{data.marks=data.original.slice();data.thumbs=null;numbers();makeThumbs();go(at(data.marks[2]))})
$('reviewView').onchange=()=>{data.view=$('reviewView').value;numbers();draw()}
$('reviewHand').onchange=()=>{data.handedness=$('reviewHand').value;numbers();draw()}
function demo(){return openSwing({...sample,marks:sample.original.slice()}).catch(e=>toast(e.message))}
on('sample',demo)
function busy(b){show('busy',b);show('form',!b);txt('error','')}
let ball=null, pendingPoint, crop
const selector=$('ballImage')
const hint='Optional · Mark the ball before the swing for a closer impact check. Otherwise timing uses your wrists.'
function leavePicker(){
 show('picker',false);show('pickBall');show('clearBall',!!ball)
 $('analyze').disabled=!file
 txt('pickBall',ball?'Move mark':'Mark ball')
 txt('ballHint',ball?'Ball marked. Keep the camera still from setup through impact.':hint)
}
function paintPicker(){
 const {x,y,w,h}=crop
 selector.width=Math.min(w,1600)
 selector.height=Math.round(selector.width*h/w)
 const ctx=selector.getContext('2d')
 ctx.drawImage(src,x,y,w,h,0,0,selector.width,selector.height)
 if(!pendingPoint)return
 const px=(pendingPoint.x*src.videoWidth-x)*selector.width/w
 const py=(pendingPoint.y*src.videoHeight-y)*selector.height/h
 const r=Math.max(4,selector.width*.04)
 ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2)
 ctx.moveTo(px-2*r,py);ctx.lineTo(px-r*.4,py);ctx.moveTo(px+r*.4,py);ctx.lineTo(px+2*r,py)
 ctx.moveTo(px,py-2*r);ctx.lineTo(px,py-r*.4);ctx.moveTo(px,py+r*.4);ctx.lineTo(px,py+2*r)
 ctx.lineWidth=r*.16;ctx.strokeStyle='#102822';ctx.stroke()
 ctx.lineWidth=r*.08;ctx.strokeStyle='#ffe56a';ctx.stroke()
}
on('pickBall',()=>{
 if(src.readyState<2||src.seeking)return txt('ballHint','Wait for the preview to load, then mark the ball.')
 src.pause();pendingPoint=null
 crop={x:0,y:0,w:src.videoWidth,h:src.videoHeight}
 show('picker');show('pickBall',false);show('clearBall',false)
 $('analyze').disabled=true;$('useBall').disabled=true
 txt('ballHint','Tap the stationary ball in the image below to zoom in.')
 paintPicker();$('picker').scrollIntoView({block:'nearest'})
})
on('ballImage',e=>{
 const rect=selector.getBoundingClientRect()
 const x=crop.x+(e.clientX-rect.left)*crop.w/rect.width
 const y=crop.y+(e.clientY-rect.top)*crop.h/rect.height
 if(!pendingPoint){
  const w=Math.round(src.videoWidth*.22),h=Math.round(src.videoHeight*.22)
  crop={x:clamp(x-w/2,0,src.videoWidth-w),y:clamp(y-h/2,0,src.videoHeight-h),w,h}
  txt('ballHint','Tap again to center the ring on the ball, then choose Use position.')
 }
 pendingPoint={x:x/src.videoWidth,y:y/src.videoHeight}
 $('useBall').disabled=false
 paintPicker()
})
on('useBall',()=>{ball=pendingPoint;leavePicker()})
on('backBall',leavePicker)
on('clearBall',()=>{ball=null;leavePicker()})
src.onplay=()=>{if(!$('picker').hidden)src.pause()}
src.onseeking=()=>{if(!$('picker').hidden)leavePicker()}
function clearPreview(){
 ball=null;leavePicker()
 src.pause();src.removeAttribute('src');src.load()
 if(previewUrl)URL.revokeObjectURL(previewUrl)
 previewUrl=null;file=null;show('review',false);show('drop');$('analyze').disabled=true;$('file').value=''
}
function promptUpload(){v.pause();
 if(!$('comparison').hidden){
  const playing=$('comparisonBody').querySelector('.cmp-controls button')
  if(playing?.textContent==='Pause')playing.click()
 }
 busy(false);clearPreview();dial.showModal()}
on('upload',promptUpload);on('again',promptUpload)
let pendingSwing
dial.onclose=()=>{job++;pendingSwing=null;show('confirmView',false);clearPreview()}
for(const btn of $('confirmView').querySelectorAll('button'))btn.onclick=async()=>{
 if(!pendingSwing)return
 pendingSwing.view=btn.textContent
 try{await openSwing(pendingSwing);dial.close()}catch(e){txt('error',e.message)}
}
on('drop',()=>$('file').click());on('replace',()=>$('file').click())
$('file').onchange=e=>{if(e.target.files[0])choose(e.target.files[0])}
on('try',async()=>{
 try{
  const res=await fetch(sampleUrl)
  const blob=await res.blob()
  $('view').value='Face-on';$('type').value='Driver';$('factor').value=1;$('handedness').value='auto'
  await choose(new File([blob],sampleUrl,{type:blob.type}),true)
 }catch{txt('error','Could not open the sample. Choose a video from your device.')}
})
async function choose(blob,test=false){
 const id=++job
 clearPreview();file=blob;previewUrl=URL.createObjectURL(file)
 txt('error','');txt('filename',blob.name)
 show('drop',false);show('review');show('try',false)
 try{
  await load(src,previewUrl)
  if(id!==job)return
  if(!Number.isFinite(src.duration)||src.duration<.6||!src.videoWidth)throw Error('Choose a clip with a known duration of at least 0.6 seconds.')
  $('start').value=0;$('end').value=Math.min(12,src.duration).toFixed(3)
  $('start').max=$('end').max=src.duration
  $('analyze').disabled=false
  if(test){
   ball={x:346/684,y:368/414}
   analyze()
  }
 }catch(e){if(id===job){txt('error',e.message);clearPreview();show('try')}}
}
for(const k of ['start','end'])$(k).onchange=()=>{src.pause();src.currentTime=clamp(+$(k).value,0,src.duration)}
window.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault();if(!document.querySelector('dialog[open]'))show('veil')
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)show('veil',false)})
window.addEventListener('drop',e=>{
 e.preventDefault();show('veil',false)
 if(!e.dataTransfer.files.length||$('popup').open||pendingSwing||!$('busy').hidden&&dial.open)return
 if(!dial.open)promptUpload()
 choose(e.dataTransfer.files[0])
})
let vision
async function model(){
 const {FilesetResolver,PoseLandmarker}=await import('./vendor/vision_bundle.mjs')
 vision??=await FilesetResolver.forVisionTasks(new URL('vendor/wasm',location.href).href)
 return PoseLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:new URL('vendor/pose.task',location.href).href,delegate:'CPU'},runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.38,minPosePresenceConfidence:.4,minTrackingConfidence:.45})
}
on('analyze',analyze)
async function analyze(){
 let speedFactor
 try{speedFactor=factor($('factor').value)}catch(e){return txt('error',e.message)}
 const start=+$('start').value,end=Math.min(+$('end').value,src.duration),len=end-start
 if(start<0||!Number.isFinite(len)||len<.599||len>12.001||!$('start').value||!$('end').value)return txt('error','Choose a range of 0.6 to 12 seconds within this video.')
 src.pause()
 const id=++job
 busy(true);txt('status','Loading pose tracking…');$('busy').querySelector('progress').value=1
 const input=document.createElement('canvas'),scale=Math.min(1,768/Math.max(src.videoWidth,src.videoHeight))
 const w=input.width=Math.round(src.videoWidth*scale),h=input.height=Math.round(src.videoHeight*scale)
 const ctx=input.getContext('2d',{alpha:false,willReadFrequently:true}),frames=[]
 const count=clamp(Math.ceil(len*40/speedFactor),24,280)
 let tracker,reference,setupHand
 const clubName=$('type').value
 function trackClub(p){
  if(!good(p))return null
  const gray=luminance(ctx.getImageData(0,0,w,h).data)
  if(!reference){reference=gray;setupHand=hand(p)}
  const moved=Math.hypot(setupHand[0]-hand(p)[0],setupHand[1]-hand(p)[1])>.055*Math.min(w,h)
  return detect(gray,w,h,p,clubName,moved?reference:null)
 }
 try{
  try{tracker=await model()}catch(e){console.error(e);throw Error('Pose tracking couldn’t load. Check your connection, allow hardware acceleration and try a recent Chrome, Edge or Safari.')}
  for(let j=0;j<count;j++){
   if(id!==job)return
   const t=start+len*j/count
   await seek(src,t)
   if(id!==job)return
   ctx.drawImage(src,0,0,w,h)
   const marks=tracker.detectForVideo(input,Math.round((t-start)*1000)).landmarks[0]
   const p=marks?.slice(0,29).map(l=>[l.x*w,l.y*h,l.visibility])||null
   frames.push({t,p,shaft:trackClub(p)})
   if(j%3===0){
    const pct=Math.round(100*(j+1)/count)
    txt('status','Tracking body and club · '+pct+'%');$('busy').querySelector('progress').value=pct
    await new Promise(r=>setTimeout(r,0))
   }
  }
  if(id!==job)return
  const marks=findPhases(realFrames(frames,speedFactor))
  let impact
  if(ball){
   txt('status','Checking ball departure…')
   const [a,,top,hit,finish]=marks
   const base=frames[a].p,ankle=mid(base,27,28)
   const height=Math.hypot(ankle[0]-base[0][0],ankle[1]-base[0][1])*src.videoHeight/h
   const box=geometry(src.videoWidth,src.videoHeight,ball,height)
   try{
    if(!Number.isFinite(height)||height<50)throw Error('Scale unavailable')
    impact=await inspect(src,box,frames[hit].t,frames[top].t,frames[finish].t,seek,()=>id===job,speedFactor)
    if(id!==job)return
    if(impact.method==='ball'){
     const {side,x,y}=box
     const patch=document.createElement('canvas')
     patch.width=patch.height=side
     for(const [key,t] of [['before',impact.previous],['after',impact.t]]){
      await seek(src,t)
      if(id!==job)return
      patch.getContext('2d').drawImage(src,x,y,side,side,0,0,side,side)
      impact[key]=patch.toDataURL('image/jpeg',.93)
     }
     // Replace only the nearest sample. Preserve the original sampling
     // density for the pose filters and remeasure the actual chosen image.
     let k=hit
     for(let j=top+1;j<finish;j++)
      if(Math.abs(frames[j].t-impact.t)<Math.abs(frames[k].t-impact.t))k=j
     ctx.drawImage(src,0,0,w,h)
     const pts=tracker.detectForVideo(input,Math.ceil(len*1000)+1000).landmarks[0]
     const p=pts?.slice(0,29).map(l=>[l.x*w,l.y*h,l.visibility])
     if(!good(p))throw Error('Unclear pose at contact')
     frames[k]={t:impact.t,p,shaft:trackClub(p)}
     marks[3]=k
    }
   }catch{
    if(id!==job)return
    impact={method:'wrist',confidence:'Low',reason:'The close-up or impact pose was unclear.'}
   }
  }
  filterTrack(frames,marks).forEach((q,i)=>frames[i].shaft=q)
  txt('status','Building your breakdown…')
  const item={file,impact,ball,frames,marks,original:marks.slice(),start,end,w,h,club:clubName,speedFactor,handedness:$('handedness').value}
  item.view=$('view').value==='auto'?cameraCheck(item).suggested:$('view').value
  if(!item.view){
   pendingSwing=item
   busy(false);show('form',false);show('confirmView')
   return
  }
  await openSwing(item)
  if(id===job)dial.close()
 }catch(e){if(id===job){busy(false);txt('error',e.message||'Unable to analyze this swing. Try another clip.')}}finally{tracker?.close()}
}
function db(action,key){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('swingline',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('swings',{keyPath:'key'})
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('swings',action==='getAll'?'readonly':'readwrite'),store=tx.objectStore('swings')
   const out=action==='getAll'?store.getAll():store[action](key)
   tx.oncomplete=()=>{db.close();resolve(out.result)}
   tx.onabort=tx.onerror=()=>{db.close();reject(tx.error)}
  }
 })
}
on('save',async()=>{
 if(!data?.file)return
 const local=data
 $('save').disabled=true
 try{
  const key=savedKey||Date.now()
  await db('put',{...local,key})
  if(local===data){data.key=savedKey=key;txt('tag','Saved swing');$('save').innerHTML=icon('save')+'Update swing'}
  toast('Swing saved in this browser.')
 }catch{toast('Could not save. Check available browser storage.')}finally{$('save').disabled=false}
})
async function library(){
 const version=navigate('library')
 const list=$('list');list.replaceChildren()
 try{
  const items=(await db('getAll')).reverse()
  if(version!==pageVersion)return
  if(!items.length)list.innerHTML='<section class="panel"><div><h3>No saved swings yet</h3><p>Upload a clip and choose Save swing after the analysis.</p></div></section>'
  for(const item of items){
   const row=document.createElement('div');row.className='panel'
   row.innerHTML='<img alt=""><div><strong></strong><p></p></div><button>Review</button><button class="plain">Delete</button>'
   if(item.thumbs)row.firstChild.src=item.thumbs[2];else row.firstChild.hidden=true
   row.querySelector('strong').textContent=item.file.name
   row.querySelector('p').textContent=[item.club,item.view,metrics(item).tempo.value+' tempo',new Date(item.key).toLocaleDateString()].join(' · ')
   row.querySelector('button').onclick=()=>review(item)
   const best=document.createElement('button')
   best.textContent=item.best?'★ Personal best':'☆ Mark best'
   best.setAttribute('aria-pressed',String(!!item.best))
   best.onclick=()=>toggleBest(item)
   row.insertBefore(best,row.lastChild)
   row.lastChild.onclick=()=>{
    popup('Delete saved swing?','<p>This removes the clip and report from this browser. Your original video file is unchanged.</p><br><button id="confirm">Delete saved copy</button>')
    on('confirm',async()=>{
     $('popup').close()
     try{await db('delete',item.key);if(item.key===savedKey){savedKey=null;delete data.key;delete data.best;txt('tag','Your swing');$('save').innerHTML=icon('save')+'Save swing'}library()}catch{toast('Could not remove the saved copy.')}
    })
   }
   list.append(row)
  }
 }catch{list.textContent='Local storage is unavailable. Allow site storage in your browser.'}
}
on('library',library)
show('try')
dial.addEventListener('close',()=>show('try'))
try{
 const frames=await (await fetch('sample.json')).json()
 const sampleTrack=await fetch('sample-club.json').then(r=>r.json()).catch(()=>({}))
 for(const [i,[x,y,u,v]] of Object.entries(sampleTrack))frames[i].shaft={grip:[x,y],head:[u,v],quality:'reviewed'}
 sample={frames,demo:true,original:[21,30,43,51,59],start:0,end:2.8028,w:684,h:414,club:'Driver',view:'Face-on'}
 await demo()
}catch{toast('The example did not load. Use Upload swing to start.')}
