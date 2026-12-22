import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inspect,geometry} from '../impact.mjs'
import {filterTrack,analyzeClub} from '../club.mjs'

test('retain both endpoints of an unchanged ball crop across many video frames',async()=>{
 const box=geometry(640,400,{x:.5,y:.5},160)
 const {side,radius}=box
 const empty=new Uint8ClampedArray(side*side*4).fill(70),ball=empty.slice()
 for(let x=-radius;x<=radius;x++)for(let y=-radius;y<=radius;y++){
  if(Math.hypot(x,y)>radius)continue
  const k=4*((side*side-1)/2+y*side+x)
  ball.fill(220,k,k+3)
 }
 const original=globalThis.document
 let time,departure=1
 const ctx={drawImage(){},getImageData:()=>({data:time<departure?ball:empty})}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const run=(rate=1)=>inspect({},box,rate,.6*rate,1.4*rate,(_,t)=>{time=t},()=>true,rate)
 try{
  const result=await run()
  assert.equal(result.method,'ball')
  assert.equal(result.confidence,'Medium')
  assert.ok(result.previous<1&&result.t>=1&&result.t-result.previous<=1/240+1e-8)
  departure=4
  const slow=await run(4)
  assert.equal(slow.method,'ball')
  assert.equal(slow.t,result.t*4)
  departure=Infinity
  assert.equal((await run()).method,'wrist')
 }finally{globalThis.document=original}
})

test('keep rapid shaft rotation but reject a one-frame reversal',()=>{
 const check=angles=>filterTrack(angles.map(t=>({shaft:{grip:[0,0],head:[Math.cos(t*Math.PI/180),Math.sin(t*Math.PI/180)]}})),[0,1,2,4,5])[3]
 assert.ok(check([5,25,45,125,205,225]))
 assert.equal(check([5,25,45,125,50,70]),null)
 assert.ok(check([5,25,45,50,55,70]))
})
test('explicit hand selects the lead elbow even when video direction changes',()=>{
 const frames=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
 const swing={frames,marks:[21,30,43,51,59],view:'Face-on'}
 for(const target of ['right','left']){
  assert.equal(analyzeClub({...swing,target,handedness:'right'}).elbow,13)
  assert.equal(analyzeClub({...swing,target,handedness:'left'}).elbow,14)
  assert.equal(analyzeClub({...swing,target}).elbow,target==='right'?13:14)
 }
})
