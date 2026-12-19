import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {metrics,observations,findPhases} from '../engine.mjs'

const frames=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
const sample={frames,marks:[21,30,43,51,59],view:'Face-on',club:'Driver'}
const get=(r,id)=>r.rows.find(x=>x.id===id)
test('sample tracks the reviewed frames and keeps screen direction',()=>{
 const r=metrics(sample)
 assert.equal(r.tempo.value,'2.8:1')
 assert.equal(r.tempo.status,'In range')
 assert.equal(get(r,'head').status,'Review')
 assert.match(get(r,'head').detail,/left/)
 assert.equal(get(r,'hips').status,'In range')
 assert.equal(get(r,'shift').status,'Reference')
 assert.equal(get(r,'path').from,35)
 assert.equal(get(r,'path').to,48)
 assert.equal(observations(sample).length,5)
 assert.ok(metrics({...sample,marks:findPhases(frames)}).rows.length>=6)
})
test('marker changes recompute the numbers',()=>{
 const r=metrics({...sample,marks:[21,30,42,51,59]})
 assert.notEqual(r.tempo.value,metrics(sample).tempo.value)
 assert.equal(get(r,'head').to,42)
})
test('zoom, translation and horizontal mirroring preserve movement magnitudes',()=>{
 const changed=structuredClone(sample)
 for(const {p} of changed.frames)for(const pt of p){
  pt[0]=1600-pt[0]*2
  pt[1]=50+pt[1]*2
 }
 const r=metrics(changed)
 for(const row of metrics(sample).rows){
  assert.ok(Math.abs(Math.abs(row.n)-Math.abs(get(r,row.id).n))<.00001,row.id)
 }
 assert.match(get(r,'head').detail,/right/)
 assert.match(get(r,'path').detail,/left/)
})
test('down-the-line tilt change uses degrees and distinguishes standing up',()=>{
 const side=structuredClone(sample)
 side.view='Down the line'
 for(let i=0;i<side.frames.length;i++){
  const p=side.frames[i].p
  for(const k of [11,12]){
   p[k][0]=(p[23][0]+p[24][0])/2+(i<40?30:0)
   p[k][1]=(p[23][1]+p[24][1])/2-52
  }
 }
 const r=metrics(side)
 assert.equal(get(r,'lean').value,'30°')
 assert.match(get(r,'lean').detail,/upright/)
 assert.equal(get(r,'lean').status,'Review')
 assert.equal(get(r,'head'),undefined)
 assert.equal(r.tip,'Check your posture at impact')
})
test('sparse samples, missing tracking and hidden landmarks suppress judgments',()=>{
 const x=structuredClone(sample)
 for(let i=31;i<39;i++)x.frames[i].p=null
 const r=metrics(x)
 assert.ok(r.weak)
 assert.ok(r.rows.every(v=>['Verify','Unavailable'].includes(v.status)))
 assert.equal(metrics({...sample,marks:[21,30,48,51,59]}).weak,true)
 const y=structuredClone(sample)
 y.frames[21].p[27][2]=.1
 assert.equal(get(metrics(y),'head').status,'Unavailable')
 assert.doesNotMatch(JSON.stringify(observations(y)),/NaN|Infinity/)
})
test('interpolates the path gap at equal height at different speeds',()=>{
 const x=structuredClone(sample)
 for(let i=0;i<x.frames.length;i++){
  const p=x.frames[i].p
  for(const k of [15,16]){
   p[k]=[i<43?300:320,i<=43?260-(i-21)*5:150+(i-43)*15,1]
  }
 }
 const r=metrics(x)
 assert.ok(Math.abs(get(r,'path').n-2000/r.height)<1e-8)
 assert.equal(get(r,'path').status,'Reference')
})
test('faster playback changes times without changing tempo or movement',()=>{
 const clip=structuredClone(sample)
 for(const f of clip.frames)f.t/=2
 const r=metrics(clip)
 assert.equal(r.tempo.down,metrics(sample).tempo.down/2)
 assert.equal(r.tempo.value,metrics(sample).tempo.value)
 assert.deepEqual(r.rows,metrics(sample).rows)
})
test('a proportional downswing with an unusually long backswing prompts a tempo check',()=>{
 const clip=structuredClone(sample)
 for(const f of clip.frames){
  if(f.t<frames[43].t)f.t=frames[43].t-(frames[43].t-f.t)*1.6
 }
 const r=metrics(clip)
 assert.equal(r.tempo.status,'Long backswing')
 assert.match(r.tempo.text,/pause/)
})
