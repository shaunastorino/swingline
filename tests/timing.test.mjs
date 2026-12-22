import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {factor,realFrames,seconds} from '../timing.mjs'
import {findPhases} from '../engine.mjs'
test('slow playback and trimming preserve the sample swing phases',()=>{
 const frames=JSON.parse(readFileSync(new URL('../sample.json',import.meta.url)))
 const slow=frames.map(({t,p})=>({t:8+4*t,p}))
 assert.deepEqual(findPhases(realFrames(slow,4)),findPhases(frames))
 assert.equal(seconds({start:8,speedFactor:4},9),'0.25')
 assert.equal(slow[0].t,8)
})
test('legacy recordings play in real time and invalid factors are rejected',()=>{
 assert.equal(seconds({start:1},2),'1.00')
 for(const rate of [0,-1,33,'NaN',Infinity])assert.throws(()=>factor(rate))
})
