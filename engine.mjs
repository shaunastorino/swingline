export const names=['Address','Takeaway','Top','Impact','Finish']
export const mid=(p,a,b)=>[(p[a][0]+p[b][0])/2,(p[a][1]+p[b][1])/2,Math.max(p[a][2],p[b][2])]
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)]
export function hand(p){
 if(p[15][2]<.25&&p[16][2]>.55)return p[16]
 if(p[16][2]<.25&&p[15][2]>.55)return p[15]
 return mid(p,15,16)
}
export function good(p){
 return p && [11,12,23,24,0].every(i=>p[i][2]>.35)&&hand(p)[2]>.35&&mid(p,27,28)[2]>.28
}
function pick(start,end,score){
 let best=-Infinity,idx=start
 for(let i=start;i<=end;i++){let s=score(i); if(s>best){idx=i; best=s}}
 return idx
}
export function findPhases(frames){
 const points=frames.map((f,i)=>({p:f.p,i,t:f.t})).filter(f=>good(f.p))
 const fail='No clear full swing found. Trim to one swing, with your feet and hands visible from setup through finish. Try a brighter, steady camera view.'
 if(points.length<12)throw Error(fail)
 const n=points.length, size=median(points.map(({p})=>dist(p[0],mid(p,27,28))))
 const avg=fn=>points.map((f,i)=>median(points.slice(Math.max(0,i-1),i+2).map(fn)))
 const x=avg(f=>hand(f.p)[0]/size), y=avg(f=>(hand(f.p)[1]-mid(f.p,23,24)[1])/size)
 let max=-Infinity,marks
 for(let t=4;t<n-5;t++){
  if(y[t]>y[t-1]||y[t]>y[t+1])continue
  const set=pick(0,t-3,i=>y[i]-.009*(points[t].t-points[i].t))
  const hit=pick(t+2,n-3,i=>y[i]-.035*(points[i].t-points[t].t))
  const fin=pick(hit+2,n-1,i=>-y[i]-.018*(points[i].t-points[hit].t)+Math.min(.05,(points[i].t-points[hit].t)*.15))
  const rise=y[set]-y[t], drop=y[hit]-y[t], exit=y[hit]-y[fin]
  if(Math.min(rise,drop)<.21||exit<.14||y[set]<-.13||y[hit]<-.16)continue
  const score=rise+drop+exit-Math.abs(x[set]-x[hit])*.42-.014*(points[fin].t-points[set].t)
  if(score<=max)continue
  let a=set
  for(let i=t-2;i>=set;i--)if(Math.hypot(x[i]-x[set],y[i]-y[set])<.044){a=i;break}
  // Allow for the delay before hand displacement exceeds the tracking noise.
  const onset=points[a].t-Math.min(.09,(points[t].t-points[a].t)*.14)
  while(a>0&&points[a].t>onset&&points[a].t-points[a-1].t<.12)a--
  const take=pick(a+1,t-1,i=>-Math.abs(Math.hypot(x[i]-x[a],y[i]-y[a])-.19))
  // Choose the lowest wrist position in the raw frames near the smoothed valley.
  const contact=pick(Math.max(t+1,hit-1),Math.min(fin-1,hit+1),i=>hand(points[i].p)[1]-mid(points[i].p,23,24)[1])
  max=score;marks=[a,take,t,contact,fin].map(i=>points[i].i)
 }
 if(!marks)throw Error(fail)
 if(frames.slice(marks[0],marks[4]+1).filter(f=>good(f.p)).length<(marks[4]-marks[0])*.65)throw Error(fail)
 return marks
}

// Screening ranges for reviewing video, not population norms. Positions are
// screen coordinates, normalized to the address nose-to-ankle distance.
const degrees = 180 / Math.PI
const hips = p => mid(p,23,24)
const shoulders = p => mid(p,11,12)
function lean(p) {
 const s = shoulders(p), b = hips(p)
 return Math.atan2(Math.abs(s[0]-b[0]), b[1]-s[1]) * degrees
}
const visible = (p, ids) => ids.every(k => p?.[k]?.[2] >= .5)
const magnitude = (n, unit='%') => Math.abs(n).toFixed(unit==='°'?0:1) + unit
function direction(n, pair, unit='%') {
 if (parseFloat(magnitude(n,unit)) === 0) return 'unchanged'
 return magnitude(n,unit)+' '+pair[Number(n>0)]
}
const horizontal = ['left','right'], vertical = ['lower','higher']
const practice = {
 tempo: 'Count four even beats. Start on one, reach the top on four and strike on the next beat. Try five easy shots and compare contact.',
 head: 'Film three half swings with a fixed camera. Let your head turn naturally. Check whether the center of your chest moves with your nose.',
 hips: 'Without a club, turn your trail pocket behind you while keeping pressure inside the trail foot. Film three rehearsals and compare the hip marker at the top.',
 posture: 'Without a club, start with your hips lightly touching a chair back. Turn slowly so your trail hip brushes it first, then your lead hip. Check the side view again.',
 height: 'Make three relaxed half swings. Compare your head and hip heights at contact on the cleanest strike. Allow your body to rise into the finish.',
 verify: 'Step through the clip and use Edit markers to set address, top and impact. If tracking drops out, film one swing in good light with a steady camera.'
}

// View and stability are inferred from 2D landmarks. A moving ankle alone
// can just be a heel lifting, so look for both feet moving together.
export function cameraCheck({frames,marks,view}){
 const [a,,,hit]=marks
 const p=frames[a]?.p
 const H=visible(p,[0,27,28])?dist(p[0],mid(p,27,28)):0
 if(!good(p)||H<=1)return {suggested:null,unreliable:true,warning:'Keep your head and both feet in view at address.'}
 const width=(i,j)=>Math.abs(p[i][0]-p[j][0])/H
 const shoulder=width(11,12),stance=width(27,28)
 const offset=Math.abs(shoulders(p)[0]-hips(p)[0])/H
 const suggested=!visible(p,[11,12,23,24])?null:
  shoulder>.18&&stance>.18&&offset<.10?'Face-on':
  shoulder<.12&&stance<.14&&offset>.07?'Down the line':null
 let last=0
 for(let i=a+1;i<=hit;i++){
  const q=frames[i]?.p
  const shift=visible(q,[27,28])&&[0,1].map(axis=>{
   const dx=q[27][axis]-p[27][axis],dy=q[28][axis]-p[28][axis]
   return dx*dy>0&&Math.min(Math.abs(dx),Math.abs(dy))>.06*H?Math.sign(dx)*(axis+1):0
  }).find(Boolean)
  if(shift&&shift===last)return {suggested,unreliable:true,warning:'Both ankle markers moved together. Check for camera movement or a step and film again with a fixed camera.'}
  last=shift
 }
 if(suggested&&view&&suggested!==view)return {suggested,unreliable:true,warning:'The setup looks like '+suggested+'. Confirm the camera angle before using these readings.'}
 return {suggested,unreliable:false,warning:suggested?'':'Camera angle unclear. Confirm the selected view before comparing swings.'}
}

export function metrics({frames,marks,view}) {
 const [a,,t,h] = marks, face = view === 'Face-on'
 const camera=cameraCheck({frames,marks,view})
 const back = frames[t].t-frames[a].t, down = frames[h].t-frames[t].t
 const ratio = back/down
 const span = frames.slice(a,h+1)
 const tracked = span.filter(x=>good(x.p)).length / span.length
 const gap = Math.max(...span.slice(1).map((v,i)=>v.t-span[i].t))
 const weak = camera.unreliable || h-t<4 || gap>down*.36 || tracked<.9 || ratio<1.15 || ratio>6 ||
  [a,t,h].some(i=>!good(frames[i].p) || hand(frames[i].p)[2]<.5)
 const height = good(frames[a].p)?dist(frames[a].p[0],mid(frames[a].p,27,28)):0
 const scaleOK = height>1 && visible(frames[a].p,[0,27,28])
 const pct = x => x*100/height
 const tempo = {
  confidence:weak?'Low':tracked>=.98&&h-t>=8?'High':'Medium',
  value:ratio.toFixed(1)+':1', back, down, weak,
  status:weak?'Check markers':ratio<2.35?'Short backswing':ratio>3.8?'Long backswing':'In range',
  text:weak?'Check the timing markers before comparing tempo.':
   ratio<2.35?'Your backswing is short relative to the downswing. Try a slower first move and compare contact.':
   ratio>3.8?'Your backswing is long relative to the downswing. Check for a pause at the top before changing your rhythm.':
   'Your timing is close to the 3:1 full-swing reference. Keep this rhythm if contact feels solid.'
 }
 const rows = []
 const sample = (i,fn,ids) => {
  const usable = p=>good(p) && visible(p,ids)
  if(!usable(frames[i].p))return null
  const chunk = frames.slice(Math.max(0,i-1),i+2).filter(v=>usable(v.p))
  return chunk.length===3 ? median(chunk.map(v=>fn(v.p))) : fn(frames[i].p)
 }
 // Missing samples stay missing in the graph. Never turn them into zeros.
 function movement({id,name,fn,ids,from=a,to=t,unit='%',dirs=horizontal,
                    limit,context,action,keep,drill,priority=0}) {
  const base = sample(from,fn,ids)
  const series = frames.slice(from,to+1).map((v,j)=>{
   const x = sample(from+j,fn,ids)
   if(x==null || base==null || (unit==='%'&&!scaleOK))return null
   return unit==='%' ? pct(x-base) : x-base
  })
  const n = series.at(-1)
  const missing = n==null || !Number.isFinite(n)
  const uncertain = weak || series.filter(x=>x!=null).length<series.length*.85
  const clear=[from,to].every(i=>ids.every(k=>frames[i].p?.[k]?.[2]>=.8))
  const flagged = limit && !missing && parseFloat(magnitude(n,unit))>limit
  const status = missing?'Unavailable':uncertain?'Verify':!limit?'Reference':flagged?'Review':'In range'
  const note = missing?'The required landmarks were unclear. Check the camera angle and keep the whole body in frame.':
   uncertain?'Check the video and markers before using this estimate.':
   (flagged?action:keep)
  const detail = missing?note:context(direction(n,dirs,unit))+' '+note
  rows.push({id,name,n:missing?null:n,unit,value:missing?'—':magnitude(n,unit),status,
   confidence:clear?'High':'Medium',from,to,series:missing?[]:series,detail,limit,priority,drill,dirs})
 }
 const core = [11,12,23,24]
 if(face) {
  movement({id:'head',name:'Head sway',fn:p=>p[0][0],ids:[0],limit:6,priority:2,
   context:d=>'At the top, your nose was '+d+' relative to setup.',
   action:'Check if your chest moved with it. Turning your head alone can shift this marker.',
   keep:'Your head was near its starting line at the top. Let it turn freely.',drill:practice.head})
  movement({id:'hips',name:'Hip sway',fn:p=>hips(p)[0],ids:[23,24],limit:6,priority:4,
   context:d=>'At the top, your hip center was '+d+' relative to setup.',
   action:'Check whether you slid over the outside of the trail foot instead of turning.',
   keep:'Your hips were still relatively centered at the top.',drill:practice.hips})
  movement({id:'shift',name:'Hip shift to impact',fn:p=>hips(p)[0],ids:[23,24],from:t,to:h,
   context:d=>'From the top to impact, your hip center finished '+d+'.',
   keep:'Compare the direction with your target. A shift toward the lead side can be useful. Video cannot measure foot pressure.'})
  movement({id:'side',name:'Side tilt change',fn:p=>{
   const s=shoulders(p),b=hips(p)
   return Math.atan2(s[0]-b[0],b[1]-s[1])*degrees
  },ids:core,to:h,unit:'°',dirs:['left','right'],
   context:d=>'At impact, the shoulder-to-hip centerline was '+d+' relative to setup.',
   keep:'Some tilt away from the target is common with a driver. Compare strikes with the same club as rotation also changes this angle.'})
 } else {
  const setup = frames[a].p
  const ballSide = good(setup)?hand(setup)[0]-hips(setup)[0]:0
  const depthDirs = Math.abs(ballSide)>.06*height ?
   (ballSide>0?['away from the ball','toward the ball']:['toward the ball','away from the ball']):horizontal
  movement({id:'lean',name:'Torso tilt change',fn:lean,ids:core,to:h,unit:'°',limit:10,priority:5,
   dirs:['more upright','more inclined'],
   context:d=>'Your torso was '+d+' at impact relative to setup.',
   action:'Compare the hip line too. Rising early can leave less room for your hands, while bending farther can crowd the strike.',
   keep:'You retained a similar forward bend through the strike.',drill:practice.posture})
  movement({id:'depth',name:'Hip depth change',fn:p=>hips(p)[0],ids:[23,24],to:h,limit:6,priority:4,dirs:depthDirs,
   context:d=>'At impact, your hip center was '+d+' relative to address.',
   action:'Check for movement toward the ball before impact. Movement away from it has a different meaning and may simply reflect rotation.',
   keep:'At impact your hip center was close to its setup line.',drill:practice.posture})
  movement({id:'topHeight',name:'Head height at top',fn:p=>-p[0][1],ids:[0],limit:6,priority:2,dirs:vertical,
   context:d=>'At the top, your nose was '+d+' relative to setup.',
   action:'Compare the knee bend and torso angle at the top. Check for a large change in posture.',
   keep:'You kept a similar head height into the transition.',drill:practice.height})
 }
 movement({id:'rise',name:'Head height at impact',fn:p=>-p[0][1],ids:[0],dirs:vertical,to:h,limit:6,priority:3,
  context:d=>'At estimated impact, your nose was '+d+' relative to setup.',
  action:'Check nearby frames. Look for an abrupt lift or dip before contact, especially on inconsistent strikes.',
  keep:'Your head returned close to its starting height. A small rise or dip is normal.',drill:practice.height})
 movement({id:'hands',name:'Hand height at impact',fn:p=>-hand(p)[1],ids:[15,16],to:h,dirs:vertical,
  context:d=>'Your wrists were '+d+' at estimated impact relative to setup.',
  keep:'A higher handle can be normal. Step through contact first, since even one frame can change this reading.'})

 // Compare the hand paths at a shared height, independent of swing speed.
 // Interpolate X between real samples but seek to the closest real frame.
 const wrist = i=>sample(i,p=>hand(p)[1],[15,16])
 const startY = wrist(a), topY = wrist(t), level = (startY+topY)/2
 function crossing(first,last,sign) {
  if(!scaleOK || startY==null || topY==null || startY-topY<.2*height)return
  for(let i=first;i<last;i++){
   const y0=wrist(i),y1=wrist(i+1)
   if(y0==null || y1==null || sign*(y1-y0)<=0)continue
   const fraction=(level-y0)/(y1-y0)
   if(fraction<0 || fraction>1 || frames[i+1].t-frames[i].t>down*.36)continue
   const x=j=>sample(j,p=>hand(p)[0],[15,16])
   return {i:fraction<.5?i:i+1, x:x(i)*(1-fraction)+x(i+1)*fraction}
  }
 }
 const up=crossing(a,t,-1), returning=crossing(t,h,1)
 if(up && returning && up.i<returning.i){
  const delta=pct(returning.x-up.x)
  const series=frames.slice(up.i,returning.i+1).map((_,j)=>{
   const x=sample(up.i+j,p=>hand(p)[0],[15,16])
   return x==null?null:pct(x-up.x)
  })
  series[0]=0
  series[series.length-1]=delta
  rows.push({id:'path',name:'Hand path gap',from:up.i,to:returning.i,series,
   n:delta,unit:'%',value:magnitude(delta),status:weak?'Verify':'Reference',
   detail:weak?'Verify the wrist tracking on both sides of the top.':
    'At half the backswing height, your wrists came down '+direction(delta,horizontal)+' relative to the way up. '+
    (face?'Compare the width of the two arcs on strikes you like.':'Compare the two paths for changes in how the hands approach the ball.')+
    ' The buttons show the nearest frames. Clubhead path may differ.'})
 }
 for(const row of rows){
  const coverage=row.series.filter(Number.isFinite).length/row.series.length
  row.confidence=row.status==='Unavailable'?'Unavailable':
   row.status==='Verify'||coverage<.85?'Low':
   coverage>=.98&&camera.suggested&&tracked>=.98&&row.confidence==='High'?'High':'Medium'
  if(row.confidence==='Low')row.status='Verify'
 }
 const focus = rows.filter(r=>r.status==='Review').sort((a,b)=>b.priority-a.priority)[0]
 const positive = rows.find(r=>r.status==='In range')
 let tip, detail, drill
 if(camera.unreliable){
  tip='Check the camera first'
  detail=camera.warning
  drill='Set the phone on a fixed support at hand height. Record one full swing with the whole body in view and confirm the camera angle.'
 } else if(weak || (!scaleOK && !focus)) {
  tip=weak?'Check the markers first':'Check the camera framing'
  detail=weak?'Timing or tracking is uncertain. Confirm the frames before making a swing change.':'Keep your nose and both ankles in frame at setup to measure distances.'
  drill=practice.verify
 } else if(focus) {
  tip=({head:'Check your head at the top',hips:'Check your turn over the trail leg',
   lean:'Check your posture at impact',depth:'Watch the hip line through impact',
   topHeight:'Check your height at the top',rise:'Watch your height through contact'})[focus.id]
  detail=focus.detail
  drill=focus.drill
 } else if(tempo.status!=='In range') {
  tip=ratio<2.35?'Give the backswing more time':'Check the pause at the top'
  detail=tempo.text
  drill=practice.tempo
 } else {
  tip='Repeat this rhythm'
  detail=tempo.text
  drill=practice.tempo
 }
 return {tempo,rows,tip,detail,drill,weak,camera,positive:tempo.status==='In range' &&
   focus ? 'Tempo is close to 3:1. Keep that rhythm as you practice.' : positive?.detail,
   tracked, height:scaleOK?height:null}
}

export function observations({frames,marks,view},report=metrics({frames,marks,view})) {
 const [base,take,,,finish]=marks.map(i=>frames[i].p)
 const {height,rows,weak}=report
 const face=view==='Face-on'
 const pct=n=>Math.round(100*Math.abs(n)/height)+'%'
 if(weak || !height)return [
  'Check that both feet and your head are visible before the swing starts.',
  'Confirm that your hands are moving away from setup.',
  'Check that your hands change direction here.',
  'Find the frame closest to contact and set the impact marker.',
  'Check that you can see the follow-through.'
 ]
 return [
  face?'Ankle spacing is '+pct(base[27][0]-base[28][0])+' of your setup height. Compare stance width with other swings using the same club.':
   'Your torso tilts '+Math.round(lean(base))+'° from vertical. Use this angle as your reference through impact.',
  'Your hands have moved '+pct(dist(hand(base),hand(take)))+' of your setup height. Replay at 0.25× to check whether your hands and chest start together.',
  rows.find(r=>r.id===(face?'hips':'topHeight')).detail,
  rows.find(r=>r.id===(face?'shift':'lean')).detail+' Check the contact frame before comparing.',
  'Your hands finished '+pct(dist(hand(finish),hand(base)))+' of your setup height from address. Play the rest of the clip to check whether you held your balance.'
 ]
}

// Conservative practice cues, not population norms. Compare consecutive
// frames against address and remove horizontal camera drift at the ankles.
export function swingChecks({frames,marks,view,target},report,club){
 const [a,,top,hit]=marks
 const checks=[]
 const face=view==='Face-on', sign=target==='left'?-1:1
 const H=report.height
 if((report.weak&&!report.camera?.unreliable)||!H||!['Face-on','Down the line'].includes(view))return checks
 const pct=x=>x*100/H
 const feet=p=>mid(p,27,28)[0]
 const lateral=p=>pct(hips(p)[0]-feet(p))
 const tilt=p=>Math.atan2(shoulders(p)[0]-hips(p)[0],hips(p)[1]-shoulders(p)[1])*degrees
 const setup=frames[a].p
 const baseClear=p=>good(p)&&visible(p,[11,12,23,24,27,28])&&hips(p)[1]-shoulders(p)[1]>.12*H
 const stable=p=>!report.camera?.unreliable&&baseClear(p)&&Math.abs(feet(p)-feet(setup))<.05*H
 const fmt=x=>Math.abs(x).toFixed(1)+'%'
 function body(title,end,test,describe,drill,blocked){
  const before=frames[a+1]?.p
  const pair=[frames[end-1]?.p,frames[end]?.p]
  const usable=!blocked&&stable(setup)&&stable(before)&&pair.every(stable)
  const flag=usable&&pair.every(p=>test(p,setup)&&test(p,before))
  checks.push({title,usable,flag,from:a,to:end,first:'Address',last:end===top?'Top':'Impact',
   evidence:usable?describe(pair[1],setup):blocked||'Check that the camera stayed still and your shoulders, hips and feet are visible in both frames.',drill})
 }
 if(face){
  const travel=(p,b)=>sign*(lateral(p)-lateral(b))
  const shift=(p,b)=>'Your hip center moved '+fmt(travel(p,b))+(travel(p,b)<0?' away from':' toward')+' the target relative to your ankles.'
  const nose=p=>pct(p[0][0]-feet(p))
  const chest=p=>pct(shoulders(p)[0]-feet(p))
  body('Upper body drift',top,(p,b)=>Math.sign(nose(frames[top].p)-nose(setup))*(nose(p)-nose(b))>6&&
   Math.sign(nose(p)-nose(b))*(chest(p)-chest(b))>3,
   (p,b)=>'At the top, your nose moved '+direction(nose(p)-nose(b),horizontal)+' and your shoulder center moved '+direction(chest(p)-chest(b),horizontal)+' relative to your ankles.',
   practice.head,![a,a+1,top-1,top].every(i=>visible(frames[i].p,[0]))&&'Keep your head in view through the top.')
  body('Backswing sway',top,(p,b)=>travel(p,b)<-6,shift,practice.hips)
  body('Target-side lean at the top',top,(p,b)=>sign*tilt(p)>10&&sign*(tilt(p)-tilt(b))>10,
   p=>'At the top, the line from your hips to your shoulders tilted '+Math.abs(tilt(p)).toFixed(1)+'° '+(sign*tilt(p)<0?'away from':'toward')+' the target. Rotation can change this angle on camera.',
   'Cross your arms and rehearse a slow turn. Pause at the top and check whether your chest tips toward the target.')
  const transition=[frames[top-1].p,frames[top].p]
  body('Hip slide',hit,(p,b)=>travel(p,b)>10&&transition.every(q=>travel(p,q)>6),
   (p,b)=>shift(p,b)+' Some movement toward the target is normal. Compare the turn through impact.',
   'Make three half swings. Let your lead pocket turn behind you as you move toward the target. Compare the finish on your best strike.',
   !transition.every(stable)&&'Check the hip and ankle markers at the top.')
 }else{
  const side=hand(setup)[0]-hips(setup)[0]
  const toward=(p,b)=>Math.sign(side)*(lateral(p)-lateral(b))
  const clearSide=Math.abs(side)>.06*H&&visible(setup,[15,16])
  body('Early extension',hit,(p,b)=>toward(p,b)>6&&lean(b)-lean(p)>5,
   (p,b)=>'Your hips moved '+fmt(toward(p,b))+(toward(p,b)>0?' toward':' away from')+' the ball. '+posture(p,b),practice.posture,
   !clearSide&&'The ball side is unclear. Film down the line with your hands visible at address.')
  function posture(p,b){
   return 'Your torso was '+Math.abs(lean(p)-lean(b)).toFixed(1)+'° '+(lean(p)<lean(b)?'more upright':'more inclined')+' at impact than at address.'
  }
  body('Loss of posture',hit,(p,b)=>Math.sign(lean(frames[hit].p)-lean(setup))*(lean(p)-lean(b))>10,posture,practice.posture)
 }
 const usable=!!club.comparable&&baseClear(setup)&&[face?top:club.up,club.down].every(i=>stable(frames[i]?.p))
 checks.push({title:face?'Casting':'Over the top',usable,flag:usable&&club.flag,club:true,
  from:face?top:club.up,to:club.down,first:face?'Top':'Backswing',last:'Downswing',
  evidence:usable?club.insight:club.comparable?'Check the camera and ankle markers in the comparison frames.':'Check the shaft with Edit club '+(face?'at the top and halfway down.':'at address and at matching hand heights on the way up and down.'),
  drill:face?'Pause at the top, then rehearse the first half of the downswing slowly. Compare the angle between your lead arm and shaft.':'Pause at the top. Rehearse a slow transition and compare the shaft at the same hand height on the way up and down.'})
 if(report.camera?.unreliable)for(const row of checks)row.evidence=report.camera.warning
 return checks.sort((x,y)=>Number(y.flag)-Number(x.flag)||Number(y.usable)-Number(x.usable))
}

// Ranking is practice priority. Flight descriptions are possibilities only.
const causeChecks={
 'Backswing sway':'Does the trail hip slide sideways instead of turning back?',
 'Target-side lean at the top':'Check whether the hips slide away while the shoulders stay over the lead foot.',
 'Upper body drift':'Check whether reaching for a longer backswing pulls your chest off center.',
 'Hip slide':'See whether the lead hip keeps moving sideways as your turn slows.',
 'Early extension':'Does the trail hip move toward the ball before the lead hip turns back?',
 'Loss of posture':'Look for the knees straightening early and lifting the chest.',
 'Casting':'Check whether the wrists start to straighten as soon as the hands change direction.',
 'Over the top':'Check whether the shoulders turn first and push the hands outward in transition.'
}
const cueGuide={
 'Backswing sway':['hips','A shift away from the target can move the low point behind the ball.','Compare hip sway at the top across three swings and look for a smaller shift away from the target.'],
 'Target-side lean at the top':['side','Changing torso tilt may make strike height and launch less consistent.','Compare three slow turns and look for less target-side tilt at the top.'],
 'Upper body drift':['head','A moving upper body can make the strike location vary.','On three half swings, compare shoulder drift at the top with this clip.'],
 'Hip slide':['shift','Sliding through contact can change the starting line if the face arrives open or closed.','Compare hip travel at impact across three shots while keeping a balanced finish.'],
 'Early extension':['depth','Less room for your hands may move contact toward the heel or toe.','On three half swings, compare hip depth at impact with address. Aim for less movement toward the ball.'],
 'Loss of posture':['lean','A large change in forward bend can affect strike height.','Look for a smaller change in torso angle on three well-struck shots.'],
 'Casting':['','An early release can change low point and launch height.','Check the shaft on three swings. Compare the change in hinge from the top to halfway down.'],
 'Over the top':['','If the club cuts across the ball and the face is open to that path, the shot may fade or slice.','Compare the shaft angles at matching hand heights on three swings. Look for a smaller gap.']
}
export function coaching(data,report,checks){
 const [a,,top,hit]=data.marks
 const {camera,tempo,rows,tip,detail,drill,weak}=report
 if(weak||!report.height)return [{
  title:tip,severity:'High',confidence:'Low',why:detail,flight:'Flight cannot be inferred from this clip.',
  drill,goal:'Confirm the view and all five markers on a steady recording.',from:a,to:hit
 }]
 const cues=[]
 for(const {title,flag,usable,from,to,drill,evidence,club} of checks){
  if(!flag||!usable||!cueGuide[title])continue
  if(title==='Loss of posture'&&checks.some(c=>c.flag&&c.usable&&c.title==='Early extension'))continue
  const [id,flight,goal]=cueGuide[title]
  const row=rows.find(r=>r.id===id)
  const confidence=club||!camera?.suggested||row?.to!==to?'Medium':row.confidence
  if(confidence==='Low'||confidence==='Unavailable')continue
  const strong=row?.limit&&Math.abs(row.n)>=1.5*row.limit
  const severity=strong||title==='Early extension'||title==='Over the top'?'High':'Moderate'
  cues.push({title,severity,confidence,why:evidence,cause:causeChecks[title],flight,drill,goal,from,to})
 }
 if(!cues.length&&checks.length&&checks.every(c=>!c.usable))return [{
  title:'Check the tracking',severity:'High',confidence:'Low',why:'No swing checks have enough clear frames.',
  flight:'Check the video before drawing conclusions about ball flight.',drill:practice.verify,
  goal:'Review all five markers and confirm your camera angle.',from:a,to:hit
 }]
 if(tempo.status!=='In range'||!cues.length){
  const focus=!cues.length&&rows.filter(r=>r.status==='Review').sort((a,b)=>b.priority-a.priority)[0]
  const timing=tempo.status!=='In range'
  cues.push({title:focus?tip:timing?tempo.status:'Repeat this rhythm',
   severity:focus||timing?'Moderate':'Low',confidence:focus?focus.confidence:tempo.confidence,
   why:focus?detail:tempo.text,flight:'Compare contact and starting line with your best shots using the same club.',
   drill:focus?drill:practice.tempo,goal:focus?'Compare '+focus.name.toLowerCase()+' on three clean strikes.':
    'Record three swings and compare the tempo ratios on your cleanest strikes.',
   from:focus?focus.from:timing?top:a,to:focus?focus.to:hit})
 }
 const rank={High:3,Moderate:2,Low:1}
 return cues.sort((a,b)=>rank[b.severity]-rank[a.severity]||Number(b.confidence==='High')-Number(a.confidence==='High'))
}
