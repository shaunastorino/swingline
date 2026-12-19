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
export function metrics({frames,marks,view,club}){
 const [a,,t,h,f]=marks,back=frames[t].t-frames[a].t,down=frames[h].t-frames[t].t
 const face=view==='Face-on', ratio=back/down
 const smooth=(i,fn)=>median(frames.slice(Math.max(0,i-1),i+2).filter(v=>good(v.p)).map(v=>fn(v.p)))
 const height=smooth(a,p=>dist(p[0],mid(p,27,28)))
 const diff=(i,fn)=>Math.abs(smooth(i,fn)-smooth(a,fn))
 const head=diff(t,p=>p[0][face?0:1])/height*100
 const hip=diff(face?t:h,p=>mid(p,23,24)[0])/height*100
 const lean=p=>{let s=mid(p,11,12),b=mid(p,23,24);return Math.atan2(Math.abs(s[0]-b[0]),b[1]-s[1])*180/Math.PI}
 const tilt=diff(h,lean)
 const gap=Math.max(...frames.slice(a+1,f+1).map((v,i)=>v.t-frames[a+i].t))
 const weak=(h-t<4||gap>down*.36||frames.slice(a,f+1).some(v=>!good(v.p))||ratio<1.15||ratio>6)
 const values=[['Swing tempo',ratio.toFixed(1)+':1'],['Backswing',back.toFixed(2)+' s'],['Downswing',down.toFixed(2)+' s'],[face?'Head sway':'Head height change',head.toFixed(1)+'%'],[face?'Hip sway':'Hip depth change',hip.toFixed(1)+'%']]
 if(!face)values.push(['Torso angle change',tilt.toFixed(0)+'°'])
 let tip,detail,drill
 const setup='With your '+club.toLowerCase()+', '
 if(!face&&tilt>=10){
  tip='Check your posture at impact'
  detail='Your torso angle changed about '+Math.round(tilt)+'° from address to estimated impact. Compare those frames to see if you stand up early.'
  drill='Rehearse slowly without a club, hips lightly touching a chair back. Turn so each hip in turn brushes the chair. Then try five easy shots and film again.'
 }else if(hip>6){
  tip=face?'Check your hip sway':'Check your hip depth'
  detail='Your hip midpoint moved '+hip.toFixed(1)+'% of your visible height '+(face?'sideways by the top. See whether you slide instead of turning.':'across the frame by impact. Check whether you moved closer to the ball.')
  drill=face?'Rehearse with your trail hip a few inches from a wall, without a club. Turn your trail pocket behind you without bumping the wall. Recheck with three half swings.':'Rehearse without a club against a chair back. Let your trail hip brush it on the backswing, then your lead hip on the way through. Film five slow swings.'
 }else if(head>6){
  tip=face?'Review your head movement':'Check your setup height'
  detail='Your nose moved '+head.toFixed(1)+'% of your visible height '+(face?'sideways':'vertically')+' by the top. Check the overlay for a shift in balance. Head rotation can also move this marker.'
  drill=setup+'make five half swings at an easy pace. Keep your balance over the middle of your feet and let your head turn naturally. Compare the next clip from the same angle.'
 }else{
  tip=ratio<2.35?'Try a smoother takeaway':ratio>3.8?'Check your transition':'Repeat your rhythm'
  detail='Your backswing lasted '+ratio.toFixed(1)+' times as long as your downswing. '+(ratio<2.35?'Test a slower start and compare contact.':ratio>3.8?'Look for a long pause at the top. Compare contact with a more continuous motion.':'See whether you can repeat this tempo across several shots.')
  drill=setup+'hit five easy shots. Count “one, two, three” to the top and “four” through contact. Record the last swing and compare timing and strike quality.'
 }
 if(weak){tip='Verify the key frames';detail='Some positions are uncertain or too widely spaced. Check address, top and impact before using the numbers.';drill='Use Edit markers to correct the key frames. For a clearer reading, film a single swing at a higher frame rate with the camera steady and both hands visible.'}
 return {values,tip,detail,drill,weak}
}
export function observations({frames,marks,view}){
 const [base,take,top,impact,finish]=marks.map(i=>frames[i].p)
 const size=dist(base[0],mid(base,27,28))
 const pct=n=>Math.round(100*Math.abs(n)/size)+'%'
 const face=view==='Face-on'
 const nose=(p,i)=>pct(p[0][i]-base[0][i])
 const hips=(p,i)=>pct(mid(p,23,24)[i]-mid(base,23,24)[i])
 const tilt=p=>{const s=mid(p,11,12),b=mid(p,23,24);return Math.round(Math.atan2(Math.abs(s[0]-b[0]),b[1]-s[1])*180/Math.PI)}
 return [
  face?'Your ankles are about '+pct(base[27][0]-base[28][0])+' of your visible height apart. Use this as a setup reference when comparing swings with the same club.':'Your torso tilts about '+tilt(base)+'° from vertical in this view. Turn on Guides to compare your head and hip positions later in the swing.',
  'Your hands have moved '+pct(dist(hand(base),hand(take)))+' of your visible height from setup in this view. Replay at 0.25× to check whether your hands and chest start together.',
  face?'Your hips have moved sideways by '+hips(top,0)+' of your visible height since setup. Compare the hip line with your head position as you change direction.':'Your head height has changed by '+nose(top,1)+' of your visible height since setup. Compare your posture with the address frame.',
  (face?'Your hip midpoint has shifted sideways by '+hips(impact,0)+' of your visible height since address.':'Your torso tilt is about '+tilt(impact)+'° here, compared with '+tilt(base)+'° at address.')+' Impact is estimated from the hands. Step through nearby frames to check contact.',
  'Your hands are '+pct(dist(hand(finish),hand(base)))+' of your visible height from their setup position. Play the remaining frames to check whether you can hold your finish without stepping.'
 ]
}
