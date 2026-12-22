// Source-pixel crop around a user-confirmed ball. No body-model scaling here.
export function geometry(width,height,point,bodyHeight) {
 const radius=Math.min(48,Math.max(2,Math.round(bodyHeight*.015)))
 const half=radius*15
 return {x:Math.round(width*point.x)-half,y:Math.round(height*point.y)-half,
  radius,side:half*2+1}
}

const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)]
function score(pixels,side,r,dx=0,dy=0){
 const center=(pixels.length-1)/2+dy*side+dx
 let sum=0,count=0
 const ring=[]
 const step=Math.max(1,Math.floor(r/3))
 for(let j=-2*r;j<=2*r;j+=step)for(let i=-2*r;i<=2*r;i+=step){
  const d=i*i+j*j, p=pixels[center+j*side+i]
  if(d<=.56*r*r){sum+=p;count++}
  if(d>=2.25*r*r && d<=4*r*r)ring.push(p)
 }
 return sum/count-median(ring)
}

// Motion alongside the ball supports a strike but cannot identify the face.
function nearby(a,b,side,r){
 let changed=0,n=0,left=0,right=0
 const step=Math.max(1,Math.floor(r/2))
 for(let y=-5*r;y<=3*r;y+=step)for(let x=-14*r;x<=14*r;x+=step){
  if(Math.abs(x)<2*r)continue
  const i=(a.length-1)/2+y*side+x
  if(Math.abs(a[i]-b[i])>32){
   changed++
   if(Math.abs(y)<=2*r){
    if(x<0)left++
    else right++
   }
  }
  n++
 }
 return {fraction:changed/n,pass:Math.max(left,right)/n>.012}
}

export function scanImpact(samples,box,wrist,window){
 const fallback=reason=>({method:'wrist',confidence:'Low',reason})
 const {side,radius:r}=box
 if(samples.length<5)return fallback('Too few samples around impact.')
 const baseline=samples.filter(s=>s.t<wrist-window*.62)
 if(baseline.length<2)return fallback('Too little footage before contact.')
 // Refine a slightly off-center click using the stable pre-contact patch.
 let best=0,dx=0,dy=0
 const step=Math.max(1,Math.round(r/2))
 for(let x=-2*step;x<=2*step;x+=step)for(let y=-2*step;y<=2*step;y+=step){
  const strength=median(baseline.map(s=>score(s.pixels,side,r,x,y)))
  if(Math.abs(strength)>Math.abs(best)){best=strength;dx=x;dy=y}
 }
 if(Math.abs(best)<22)return fallback('The marked ball did not stand out from its background.')
 const signal=samples.map(s=>score(s.pixels,side,r,dx,dy)/best)
 if(signal.slice(0,baseline.length).some(v=>v<.55 || v>1.65))
  return fallback('The ball position was unstable before impact.')
 for(let i=baseline.length;i<samples.length-1;i++){
  const prev=samples[i-1],hit=samples[i],post=samples.slice(i)
  if(Math.abs(hit.t-wrist)>window || signal[i-1]<.55 || signal[i]>.4)continue
  if(hit.t-prev.t>.085 || post.at(-1).t-hit.t<.035 || signal.slice(i).some(v=>v>.55))continue
  // Reject a nearby replacement spot, e.g. a camera bump that moved the ball.
  const moved=post.slice(-2).every(s=>{
   for(let x=-3*r;x<=3*r;x+=r)for(let y=-3*r;y<=3*r;y+=r){
    if(score(s.pixels,side,r,x,y)/best>.76)return true
   }
   return false
  })
  if(moved)return fallback('A similar spot remained nearby. Check for camera movement.')
  const motion=[nearby(prev.pixels,hit.pixels,side,r),
    nearby(samples[i-2].pixels,prev.pixels,side,r),nearby(hit.pixels,post[1].pixels,side,r)]
  if(motion.some(m=>m.fraction>.55))return fallback('Too much background movement near the ball.')
  const supported=motion.some(m=>m.pass && m.fraction>.018) && Math.abs(hit.t-wrist)<=.075 && Math.abs(best)>38
  return {method:'ball',confidence:supported?'High':'Medium',t:hit.t,previous:prev.t,
   reason:supported?'Ball departure lines up with wrist timing and motion near the strike.':
    'The marked spot changed and stayed clear. Check for shadows or an obstruction.'}
 }
 return fallback('No clear, sustained ball departure near the wrist estimate.')
}

// Retain both ends of a stationary crop. Its pixels can stay unchanged
// for many video frames before the ball departs or after it leaves.
// A 240 Hz sweep resolves ordinary 24–240 fps footage without assuming
// constant frame rate or relying on display refresh callbacks.
export async function inspect(video,box,wrist,top,finish,seek,active,speedFactor=1){
 wrist/=speedFactor;top/=speedFactor;finish/=speedFactor
 const window=Math.min(.3,Math.max(.125,(wrist-top)*.55))
 const lo=Math.max(top,wrist-window*1.6),hi=Math.min(finish,wrist+window+.1)
 const canvas=document.createElement('canvas')
 const {x,y,side}=box
 canvas.width=canvas.height=side
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 const samples=[]
 for(let i=0;lo+i/240<=hi;i++){
  const t=lo+i/240
  if(!active())return
  await seek(video,t*speedFactor)
  if(!active())return
  ctx.drawImage(video,x,y,side,side,0,0,side,side)
  const rgba=ctx.getImageData(0,0,side,side).data
  const pixels=new Uint8Array(side*side)
  let different=false
  const last=samples.at(-1)?.pixels
  for(let k=0;k<pixels.length;k++){
   pixels[k]=(rgba[4*k]+2*rgba[4*k+1]+rgba[4*k+2])>>2
   if(last?.[k]!==pixels[k])different=true
  }
  if(different)samples.push({t,pixels})
  else if(samples.at(-2)?.pixels===last && samples.at(-1).t-samples.at(-2).t<1/30)samples.at(-1).t=t
  else samples.push({t,pixels:last})
 }
 const result=scanImpact(samples,box,wrist,window)
 if(result.method==='ball'){
  result.previous*=speedFactor
  result.t*=speedFactor
 }
 return result
}
