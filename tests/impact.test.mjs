import {test} from 'node:test'
import assert from 'node:assert/strict'
import {geometry,scanImpact,inspect} from '../impact.mjs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const box=geometry(684,414,{x:346/684,y:368/414},160)
const {side,radius:r}=box
function frame(x=0,club=false){
 const a=new Uint8Array(side*side).fill(70)
 const center=(a.length-1)/2
 for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
  if(x!==null && Math.hypot(i,j)<=r)a[center+j*side+i+x]=220
  if(club)a[center+j*side+i-6*r]=5
 }
 return a
}
function scan(fn){
 const sequence=Array.from({length:15},(_,i)=>({t:.8+i/30,pixels:fn(i)}))
 return scanImpact(sequence,box,1,.14)
}
test('persistent departure near the wrist estimate with passing motion',()=>{
 const result=scan(i=>frame(i<6?0:null,i===5))
 assert.equal(result.t,1)
 assert.equal(result.confidence,'High')
})
test('departure without supporting motion gets lower confidence',()=>{
 assert.equal(scan(i=>frame(i<6?0:null)).confidence,'Medium')
})
test('no movement, transient obstruction and lost contrast preserve wrist timing',()=>{
 for(const fn of [()=>frame(),i=>frame(i===6?null:0),()=>frame(null)])
  assert.equal(scan(fn).method,'wrist')
})
test('a nearby displaced spot suggests camera movement',()=>{
 assert.equal(scan(i=>frame(i<6?0:2*r)).method,'wrist')
})
test('scan cancellation stops further video seeks',async()=>{
 let active=true,count=0
 const old=globalThis.document
 try{
  globalThis.document={createElement:()=>({getContext:()=>({})})}
  assert.equal(await inspect({},box,1,.6,1.4,async()=>{count++;active=false},()=>active),undefined)
  assert.equal(count,1)
 }finally{globalThis.document=old}
})
for(const format of ['mp4','webm']){
 test('sample '+format+' detects departure between frames 50 and 51',t=>{
  const file=fileURLToPath(new URL('../sample.'+format,import.meta.url))
  let bytes
  try{
   bytes=execFileSync('ffmpeg',['-loglevel','error','-i',file,'-vf',
    `format=gray,crop=${side}:${side}:${box.x}:${box.y}`,'-f','rawvideo','-'])
  }catch(e){if(e.code==='ENOENT')return t.skip('Install ffmpeg to test video decoding');throw e}
  const size=side*side
  const samples=Array.from({length:bytes.length/size},(_,i)=>({
   t:i*1.001/30,pixels:bytes.subarray(size*i,size*(i+1))
  })).slice(43,58)
  const result=scanImpact(samples,box,1.668,.15)
  assert.equal(result.method,'ball')
  assert.equal(result.previous,samples[7].t)
  assert.equal(result.t,samples[8].t)
 })
}
