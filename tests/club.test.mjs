import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {detect,filterTrack,analyzeClub,shaftLean,inclination,hinge} from '../club.mjs'
const read=file=>JSON.parse(readFileSync(new URL('../'+file,import.meta.url)))
const frames=read('sample.json'),annotations=read('sample-club.json')
const marks=[21,30,43,51,59]
const sample={frames,marks,view:'Face-on'}
const c=(grip,head)=>({grip,head,quality:'manual'})
const corrections={}
for(const [i,[x,y,u,v]] of Object.entries(annotations))corrections[i]=c([x,y],[u,v])
test('signed lean and projected plane use different reference axes',()=>{
 const q=c([50,10],[40,110])
 assert.ok(Math.abs(shaftLean(q,1)-5.71)<.01)
 assert.equal(shaftLean(q,-1),-shaftLean(q,1))
 assert.ok(Math.abs(shaftLean(q,1)+inclination(q)-90)<.001)
 assert.equal(shaftLean(c([0,0],[30,0]),1),null)
})
test('straight extension has zero hinge and hidden elbow suppresses lag',()=>{
 const p=structuredClone(frames[21].p)
 p[13]=[0,0,1];p[15]=[0,50,1]
 assert.equal(hinge(p,c([0,50],[0,100]),13),0)
 assert.equal(hinge(p,c([0,50],[50,50]),13),90)
 p[13][2]=.1
 assert.equal(hinge(p,c([0,50],[50,50]),13),null)
})
test('old saves, blank video and isolated lines produce no false measurements',()=>{
 assert.equal(analyzeClub(sample).count,0)
 assert.equal(detect(new Uint8Array(684*414),684,414,frames[21].p,'Driver'),null)
 const copy=structuredClone(frames)
 copy[33].shaft=corrections[33]
 assert.equal(filterTrack(copy,marks)[33],null)
})
test('reviewed frames, manual removal and mirrored target work',()=>{
 const r=analyzeClub({...sample,corrections})
 assert.equal(r.count,39)
 assert.equal(r.rows.at(-1).value,'—')
 assert.equal(r.down,48)
 assert.equal(r.flag,false)
 assert.equal(analyzeClub({...sample,corrections,target:'left'}).rows[0].value,'-6°')
 assert.equal(analyzeClub({...sample,corrections:{...corrections,43:null}}).rows[3].value,'—')
})
test('down-the-line prompts need both steepening and outward movement',()=>{
 const lines={21:c([100,160],[150,240]),35:c([100,210],[40,160]),48:c([140,210],[120,110])}
 const swing={...sample,view:'Down the line',corrections:lines}
 assert.equal(analyzeClub(swing).flag,true)
 lines[48]=c([140,210],[80,160])
 assert.equal(analyzeClub(swing).flag,false)
})
test('early release prompt requires an opening hinge',()=>{
 const copy=structuredClone(frames)
 for(const i of [43,48]){
  copy[i].p[13]=[100,100,1]
  copy[i].p[15]=[100,150,1]
  copy[i].p[16]=[100,i===43?164:268,1]
 }
 const lines={43:c([100,150],[180,150]),48:c([100,150],[100,250])}
 assert.equal(analyzeClub({...sample,frames:copy,corrections:lines}).flag,true)
})
for(const ext of ['mp4','webm'])test('detect real shafts without access to reviewed positions, '+ext,t=>{
 const n=684*414
 let raw
 try{raw=execFileSync('ffmpeg',['-loglevel','error','-i',fileURLToPath(new URL('../sample.'+ext,import.meta.url)),'-pix_fmt','gray','-f','rawvideo','-'],{maxBuffer:3e7})}
 catch(e){if(e.code==='ENOENT')return t.skip('ffmpeg unavailable');throw e}
 const copy=structuredClone(frames)
 for(let i=21;i<=59;i++)copy[i].shaft=detect(raw.subarray(i*n,(i+1)*n),684,414,copy[i].p,'Driver',i>26?raw.subarray(0,n):null)
 const track=filterTrack(copy,marks)
 let near=0
 for(let i=21;i<=51;i++){
  const q=track[i]
  if(q&&Math.hypot(q.head[0]-corrections[i].head[0],q.head[1]-corrections[i].head[1])<25)near++
 }
 t.diagnostic(near+' of 31 head estimates within 25 pixels at 684×414')
 assert.ok(near>=19)
 assert.ok(track[43]&&Math.abs(inclination(track[43])-20)<5)
})
