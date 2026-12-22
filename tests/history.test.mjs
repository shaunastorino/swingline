import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {historyRow,summarize} from '../history.mjs'
const frames=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
const sample={frames,marks:[21,30,43,51,59],view:'Face-on',club:'Driver'}
test('speed scales time once, preserving tempo and saved measurements',()=>{
 const normal=historyRow(sample),slow=historyRow({...sample,speedFactor:4})
 assert.ok(normal.back>0)
 assert.equal(slow.back,normal.back/4)
 assert.equal(slow.down,normal.down/4)
 assert.equal(slow.tempo,normal.tempo)
 assert.equal(historyRow({...sample,speedFactor:0}).tempo,normal.tempo)
})
test('weak timing counts as a save without inflating consistency or recurring flags',()=>{
 const now=Date.now()
 const row=historyRow({...sample,key:now})
 const weak=historyRow({...sample,marks:[21,30,48,51,59],key:now-1})
 assert.equal(weak.tempo,null)
 const stats=summarize([row,weak],now)
 assert.equal(stats.week,2)
 assert.equal(stats.valid.length,1)
 assert.equal(stats.variation,null)
 assert.deepEqual(stats.recurring,[])
 assert.deepEqual(summarize([row,row,weak],now).recurring.map(c=>c.total),[2])
 assert.equal(summarize([row,row,row],now).variation,0)
})
test('weekly bins use local calendar days and exclude future saves',()=>{
 const now=+new Date(2026,2,11,12)
 const rows=[-14,-13,-7,-6,0,1].map(d=>({item:{key:+new Date(2026,2,11+d)},tempo:3,checks:[]}))
 const s=summarize(rows,now)
 assert.equal(s.week,2)
 assert.equal(s.last,2)
 assert.equal(s.prior,3)
 assert.equal(summarize([]).tempo,null)
})
