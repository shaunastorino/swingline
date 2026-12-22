import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cameraCheck,metrics,coaching,swingChecks} from '../engine.mjs'
import {analyzeClub} from '../club.mjs'
const frames=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
const sample={frames,marks:[21,30,43,51,59],view:'Face-on'}
test('camera uses setup proportions and respects mirrored views',()=>{
 assert.equal(cameraCheck(sample).suggested,'Face-on')
 const s=structuredClone(sample)
 s.view='Down the line'
 assert.ok(metrics(s).weak)
 for(const k of [11,12])s.frames[21].p[k][0]=380
 for(const k of [27,28])s.frames[21].p[k][0]=340
 assert.equal(cameraCheck(s).suggested,'Down the line')
 for(const pt of s.frames[21].p)pt[0]=684-pt[0]
 assert.equal(cameraCheck(s).suggested,'Down the line')
 assert.ok(!cameraCheck(s).unreliable)
})
test('camera pan overrides movement judgments, checks and coaching',()=>{
 for(const axis of [0,1]){
  const s=structuredClone(sample)
  for(let i=22;i<=51;i++)for(const p of s.frames[i].p)p[axis]-=Math.min(i-21,20)*1.1
  const r=metrics(s),checks=swingChecks(s,r,analyzeClub(s))
  assert.ok(r.camera.unreliable)
  assert.ok(r.rows.every(row=>row.status==='Verify'&&row.confidence==='Low'))
  assert.ok(checks.every(x=>!x.usable&&!x.flag))
  assert.match(r.tip,/camera/i)
  const [cue]=coaching(s,r,checks)
  assert.equal(cue.title,r.tip)
  assert.equal(cue.confidence,'Low')
 }
})
test('unclear landmarks lower only the relevant confidence, missing setup is safe',()=>{
 const s=structuredClone(sample)
 s.frames[43].p[0][2]=.4
 const r=metrics(s)
 assert.equal(r.rows.find(x=>x.id==='head').confidence,'Unavailable')
 assert.equal(r.rows.find(x=>x.id==='hips').confidence,'High')
 s.frames[21].p=null
 assert.equal(metrics(s).camera.unreliable,true)
})
test('coaching ranks possible faults, excludes unclear checks and retains evidence frames',()=>{
 const r=metrics(sample),checks=swingChecks(sample,r,analyzeClub(sample))
 const cue=coaching(sample,r,checks)[0]
 assert.equal(cue.title,'Upper body drift')
 assert.deepEqual([cue.from,cue.to],[21,43])
 for(const key of ['flight','why','drill','goal','severity','confidence'])assert.ok(cue[key])
 const fake={flag:true,usable:true,from:35,to:48,club:true,drill:'Replay',evidence:'Compare'}
 const cues=coaching(sample,r,[{...fake,title:'Casting'},{...fake,title:'Over the top'},{...fake,title:'Hip slide',usable:false}])
 assert.deepEqual(cues.map(c=>c.title),['Over the top','Casting'])
 assert.ok(coaching(sample,r,[]).length)
})
