import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {metrics,swingChecks} from '../engine.mjs'
import {analyzeClub} from '../club.mjs'
const source=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
const check=s=>swingChecks(s,metrics(s),analyzeClub(s))
const find=(s,title)=>check(s).find(r=>r.title===title)
function clip(view='Face-on'){
 const frames=structuredClone(source)
 for(const f of frames){
  for(const k of [0,11,12,23,24,27,28])f.p[k]=[...source[21].p[k]]
  if(view!=='Face-on'){
   for(const k of [11,12])f.p[k][0]+=36
   for(const k of [15,16])f.p[k][0]+=60
  }
 }
 return {frames,marks:[21,30,43,51,59],view}
}
function move(s,indices,keys,dx){
 for(const i of indices)for(const k of keys)s.frames[i].p[k][0]+=dx
}
test('sway requires sustained trail-side movement and follows target direction',()=>{
 const s=clip()
 move(s,[43],[23,24],-16)
 assert.equal(find(s,'Backswing sway').flag,false)
 move(s,[42],[23,24],-16)
 assert.ok(find(s,'Backswing sway').flag)
 assert.equal(find({...s,target:'left'},'Backswing sway').flag,false)
 assert.equal(find(s,'Early extension'),undefined)
})
test('nose movement alone cannot establish upper body drift',()=>{
 const s=clip()
 move(s,[42,43],[0],-15)
 assert.equal(find(s,'Upper body drift').flag,false)
 move(s,[42,43],[11,12],-10)
 assert.ok(find(s,'Upper body drift').flag)
})
test('separate top tilt and hip slide with screen-relative direction',()=>{
 const s=clip()
 move(s,[42,43],[11,12],18)
 move(s,[50,51],[23,24],24)
 for(const name of ['Target-side lean at the top','Hip slide']){
  assert.ok(find(s,name).flag)
  assert.equal(find({...s,target:'left'},name).flag,false)
 }
 s.marks[3]=49
 assert.equal(find(s,'Hip slide').flag,false)
})
test('early extension requires lost depth toward the ball and standing up',()=>{
 const s=clip('Down the line')
 move(s,[50,51],[11,12],-24)
 assert.ok(find(s,'Loss of posture').flag)
 assert.equal(find(s,'Early extension').flag,false)
 move(s,[50,51],[23,24],16)
 assert.ok(find(s,'Early extension').flag)
 for(const f of s.frames)for(const p of f.p)p[0]=684-p[0]
 assert.ok(find(s,'Early extension').flag)
 assert.equal(find(s,'Casting'),undefined)
 s.frames[21].p[15][2]=.2
 assert.equal(find(s,'Early extension').usable,false)
})
test('tracking gaps, camera shifts and weak timing suppress advice',()=>{
 const s=clip()
 move(s,[42,43],[0,11,12,23,24,27,28],-25)
 assert.equal(find(s,'Backswing sway').usable,false)
 s.frames[42].p=null
 assert.equal(find(s,'Hip slide').usable,false)
 s.marks[3]=45
 assert.deepEqual(check(s),[])
})
test('manual changes add and remove over-the-top evidence',()=>{
 const s=clip('Down the line')
 const line=(grip,head)=>({grip,head,quality:'manual'})
 s.corrections={21:line([100,160],[150,240]),35:line([100,210],[40,160]),48:line([140,210],[120,110])}
 const flag=find(s,'Over the top')
 assert.ok(flag.flag)
 assert.deepEqual([flag.from,flag.to],[35,48])
 s.corrections[48]=null
 assert.equal(find(s,'Over the top').usable,false)
})
test('a sudden reversal across adjacent samples is not sustained drift',()=>{
 const s=clip()
 move(s,[42],[0,11,12],-16)
 move(s,[43],[0,11,12],16)
 assert.equal(find(s,'Upper body drift').flag,false)
})
test('casting needs clear shaft endpoints and a visible forearm',()=>{
 const s=clip()
 for(const i of [43,48]){
  s.frames[i].p[13]=[100,100,1]
  s.frames[i].p[15]=[100,150,1]
  s.frames[i].p[16]=[100,i===43?164:268,1]
 }
 s.corrections={43:{grip:[100,150],head:[180,150],quality:'manual'},48:{grip:[100,150],head:[100,250],quality:'manual'}}
 assert.ok(find(s,'Casting').flag)
 s.corrections[48].quality='estimated'
 assert.equal(find(s,'Casting').usable,false)
 s.corrections[48].quality='visible'
 s.frames[48].p[13][2]=.2
 assert.equal(find(s,'Casting').usable,false)
})
