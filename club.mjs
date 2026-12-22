import {hand,mid,good} from './engine.mjs?v=7'

const deg=180/Math.PI
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const angle=([x,y],[u,v])=>Math.atan2(v-y,u-x)*deg
const turn=(a,b)=>Math.abs((a-b+540)%360-180)
export const shaftAngle=c=>angle(c.grip,c.head)
export const inclination=c=>Math.asin(Math.abs(Math.sin(shaftAngle(c)/deg)))*deg
const size=p=>distance(p[0],mid(p,27,28))

// Search for a narrow ridge (either polarity) on lines passing near the
// wrist midpoint. Require support in multiple separated shaft sections.
export function detect(gray,w,h,p,club,ref){
 if(!good(p)||hand(p)[2]<.5)return null
 const [x,y]=hand(p),height=size(p)
 if(height<60||height>h*1.3)return null
 const length=height*(club==='Driver'?.74:club==='Wedge'?.57:club==='Iron'?.61:.68)
 const range=ref && y<mid(p,23,24)[1]-height*.12?14:6
 const r=Math.max(2,Math.round(height*.017))
 function ray(theta,offset){
  const u=Math.cos(theta/deg),v=Math.sin(theta/deg)
  const gx=x-v*offset,gy=y+u*offset
  const nx=Math.round(-v*r),ny=Math.round(u*r),d=ny*w+nx
  let score=0,coverage=0,extent=0,parts=0
  for(let j=5;j<=41;j++){
   const a=Math.round(gx+u*length*j/30),b=Math.round(gy+v*length*j/30)
   if(a<r||b<r||a>=w-r||b>=h-r)break
   const k=b*w+a
   const l=gray[k]-gray[k-d],m=gray[k]-gray[k+d]
   const change=ref?Math.abs(gray[k]-ref[k]):255
   const strength=change<13?0:l*m>0?Math.min(Math.abs(l),Math.abs(m),change):0
   if(j>32){score-=(range===14?2:.35)*Math.min(70,strength);continue}
   if(strength>=12){
    coverage++
    parts|=1<<Math.floor((j-5)/6)
    extent=j
   }
   score+=Math.min(70,strength)
  }
  // Reject a ray through the player's torso or along the horizon behind it.
  const torsoX=(p[11][0]+p[12][0]+p[23][0]+p[24][0])/4
  const torsoY=(p[11][1]+p[12][1]+p[23][1]+p[24][1])/4
  if(Math.hypot(gx+u*length*.52-torsoX,gy+v*length*.52-torsoY)<.20*height)score*=.26
  return {theta,offset,score,coverage,extent,parts,gx,gy,u,v}
 }
 const candidates=[]
 for(let t=-180;t<180;t+=1){
  let best=null
  for(let s=-range;s<=range;s++){
   const q=ray(t,s*r*.75)
   if(!best||q.score>best.score)best=q
  }
  candidates.push(best)
 }
 candidates.sort((a,b)=>b.score-a.score)
 const first=candidates[0]
 if(first.score<160)return null
 let best=first
 for(let j=-5;j<=5;j++)for(let k=-4;k<=4;k++){
  const q=ray(first.theta+j*.4,first.offset+k*r*.25)
  if(q.score>best.score)best=q
 }
 const {gx,gy,u,v,score,extent,parts,coverage}=best
 const rival=candidates.find(q=>turn(q.theta,best.theta)>12)
 if(coverage<10||extent<18||(parts&3)!==3||score<235||score<rival.score*1.08)return null
 // Look for a wider terminal feature near the last shaft support.
 const along=(s,n)=>[Math.round(gx+s*u-v*n),Math.round(gy+s*v+u*n)]
 let peak=0,end=length*Math.min(1,extent/30+.05)
 for(let j=Math.max(16,extent-5);j<=Math.min(35,extent+7);j++){
  const s=length*j/30
  let evidence=0
  for(let a=-1;a<=1;a++)for(let b=-2;b<=2;b++){
   const [ix,iy]=along(s+a*r,b*r)
   if(ix<r||iy<r||ix>=w-r||iy>=h-r)continue
   const k=iy*w+ix
   const difference=ref?Math.abs(gray[k]-ref[k]):Math.max(0,100-gray[k])
   evidence+=Math.min(100,Math.max(0,difference-24))
  }
  evidence-=Math.abs(j-29)*10
  if(evidence>peak){peak=evidence;end=s}
 }
 const head=along(end,0)
 if(head[0]<0||head[1]<0||head[0]>=w||head[1]>=h)return null
 return {grip:[gx,gy],head,quality:peak>=160?'visible':'estimated'}
}

export function luminance(rgba){
 const pixels=new Uint8Array(rgba.length/4)
 for(let i=0;i<pixels.length;i++)pixels[i]=(rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2])>>2
 return pixels
}

// Reject isolated lines and sudden reversals. Don't interpolate across gaps.
export function filterTrack(frames,marks){
 const [a,,top,hit,f]=marks
 const raw=frames.map(v=>v.shaft)
 return raw.map((q,i)=>{
  if(!q||i<a||i>f)return null
  const maxTurn=i<top?55:105
  const adjacent=[i-1,i+1].filter(k=>k>=a&&k<=f&&raw[k])
  if(!adjacent.some(k=>turn(shaftAngle(q),shaftAngle(raw[k]))<maxTurn))return null
  // A fast downswing can legitimately rotate through a large angle.
  // Reject single-frame detours that immediately return to the same line.
  if(i>top && i<hit && adjacent.length===2){
   const before=shaftAngle(raw[i-1]),after=shaftAngle(raw[i+1])
   if(turn(before,after)<25 && Math.min(turn(before,shaftAngle(q)),turn(after,shaftAngle(q)))>55)return null
  }
  if(i<top && adjacent.length===2 && turn(shaftAngle(raw[i-1]),shaftAngle(raw[i+1]))>90)return null
  if(i>hit && !adjacent.some(k=>turn(shaftAngle(q),shaftAngle(raw[k]))<75))return null
  return q
 })
}

export function clubAt(data,i){
 return data.corrections?.[i]!==undefined?data.corrections[i]:data.frames[i]?.shaft
}
export function hinge(p,c,elbow){
 if(!c||!p||p[elbow][2]<.55||p[elbow+2][2]<.55||distance(p[elbow],p[elbow+2])<size(p)*.07)return null
 return turn(angle(p[elbow],p[elbow+2]),shaftAngle(c))
}
export function shaftLean(c,sign){
 if(!c||c.head[1]<=c.grip[1]||inclination(c)<62)return null
 return sign*Math.atan2(c.grip[0]-c.head[0],c.head[1]-c.grip[1])*deg
}

export function analyzeClub(data){
 const {frames,marks,view}=data
 const [a,,top,hit,f]=marks,base=frames[a].p
 const face=view==='Face-on'
 const target=data.target==='left'?-1:1
 // Right-handed golfers lead with the left arm (MediaPipe elbow 13).
 const elbow=data.handedness==='right'?13:data.handedness==='left'?14:
  (base[11][0]-base[12][0])*target>0?13:14
 const track=frames.map((_,i)=>i>=a&&i<=f?clubAt(data,i):null)
 const count=track.filter(Boolean).length
 const halfway=(from,to)=>{
  const level=(hand(base)[1]+hand(frames[top].p)[1])/2
  const rise=hand(base)[1]-level
  let best=null,error=rise*.33
  for(let i=from+1;i<to;i++){
   if(!track[i]||!good(frames[i].p))continue
   const diff=Math.abs(level-hand(frames[i].p)[1])
   if(diff<error){best=i;error=diff}
  }
  return best
 }
 const up=halfway(a,top),down=halfway(top,hit)
 const rows=[]
 function add(title,i,value,note){
  rows.push({title,i,value:value==null?'—':Math.round(value)+'°',note})
 }
 const setup=track[a]
 add(face?'Address lean':'Address plane',a,face?shaftLean(setup,target):setup&&inclination(setup),
  face?'Positive means the grip is closer to the target than the head.':'The dashed line extends the setup shaft. Angles are measured from horizontal.')
 for(const [title,i] of [['Backswing plane',up],['Downswing plane',down]]){
  add(title,i,i==null?null:inclination(track[i]),'Projected shaft angle from horizontal near half the hand rise. A steeper shaft gives a larger angle.')
 }
 let insight='Check the shaft line against the video. Use Edit club to mark missing or incorrect frames.'
 let flag=false,canCompare=false
 if(face){
  const lag=i=>i==null?null:hinge(frames[i].p,track[i],elbow)
  const first=lag(top),next=lag(down)
  const explanation='Angle between the lead forearm and shaft. A straight extension reads 0°. Rotation toward the camera changes the projected angle.'
  add('Hinge at top',top,first,explanation)
  add('Mid-downswing lag',down,next,explanation)
  const nearBall=!data.ball||!track[hit]||distance(track[hit].head,[data.ball.x*data.w,data.ball.y*data.h])<.14*size(base)
  const lean=nearBall?shaftLean(track[hit],target):null
  add('Impact lean',hit,lean,'Positive means forward lean. Hidden when the club is far from vertical, far from a marked ball or unclear. Check contact timing first.')
  if(Math.abs(base[11][0]-base[12][0])>.06*size(base) && first!=null && next!=null && track[top].quality!=='estimated' && track[down].quality!=='estimated'){
   const loss=first-next
   canCompare=true
   flag=loss>35&&next<45
   insight=flag?'Possible early release. The projected hinge opened by '+Math.round(loss)+'° before the hands reached halfway down. Verify both frames before working on casting.':
    'Compare hinge at the top and halfway down. Watch for the club and lead arm straightening early. A change in camera perspective can also change these angles.'
  }
 }else if(up!=null && down!=null && setup){
  const toward=Math.sign(setup.head[0]-setup.grip[0])
  const out=c=>.5*(c.head[0]+c.grip[0])
  const delta=(out(track[down])-out(track[up]))*toward/size(base)
  const steep=inclination(track[down])-inclination(track[up])
  const comparable=Math.abs(hand(frames[up].p)[1]-hand(frames[down].p)[1])<.08*size(base)
  if(comparable&&[setup,track[up],track[down]].every(q=>q.quality!=='estimated')&&Math.abs(setup.head[0]-setup.grip[0])>.08*size(base)){
   canCompare=true
   flag=delta>.06&&steep>8
   insight=flag?'Possible over-the-top move. At similar hand heights the shaft midpoint moved '+(100*delta).toFixed(1)+'% of setup height toward the ball and the shaft steepened by '+steep.toFixed(1)+'°. Check both frames against the setup line.':
    'Compare the two plane readings at similar hand heights. Look for a steeper shaft moving toward the ball on the way down. This cannot determine the club path through contact.'
  }
 }
 return {track,count,total:f-a+1,rows,insight,flag,comparable:canCompare,face,up,down,elbow}
}
