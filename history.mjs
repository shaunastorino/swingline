import {metrics,swingChecks} from './engine.mjs?v=7'
import {analyzeClub} from './club.mjs?v=7'

const average=xs=>xs.length?xs.reduce((sum,n)=>sum+n,0)/xs.length:null
const ratio=n=>n==null?'—':n.toFixed(1)+':1'
const seconds=n=>n==null?'—':n.toFixed(2)+' s'
const date=t=>new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})

export function historyRow(item){
 const row={item,tempo:null,back:null,down:null,checks:[]}
 try{
  const report=metrics(item)
  if(report.weak||report.tempo.weak)return row
  const [a,,t,h]=item.marks.map(i=>item.frames[i].t)
  const factor=Number(item.speedFactor)>0?Number(item.speedFactor):1
  if(!(a<t&&t<h&&Number.isFinite(h-a)&&Number.isFinite(factor)))return row
  row.back=(t-a)/factor
  row.down=(h-t)/factor
  row.tempo=row.back/row.down
  row.checks=swingChecks(item,report,analyzeClub(item)).filter(c=>c.usable)
 }catch{
  // An incomplete legacy record should not hide the rest of the library.
 }
 return row
}

export function summarize(rows,now=Date.now()){
 const day=new Date(now)
 day.setHours(0,0,0,0)
 day.setDate(day.getDate()-6)
 const start=+day
 day.setDate(day.getDate()-7)
 const previous=+day
 const valid=rows.filter(r=>r.tempo!=null)
 const tempo=average(valid.map(r=>r.tempo))
 const variation=valid.length<3?null:100*Math.sqrt(average(valid.map(r=>(r.tempo-tempo)**2)))/tempo
 const counts=new Map()
 for(const row of valid)for(const c of row.checks){
  const rec=counts.get(c.title)||{title:c.title,total:0,flagged:0}
  rec.total++
  if(c.flag)rec.flagged++
  counts.set(c.title,rec)
 }
 const recurring=[...counts.values()].filter(c=>c.flagged>=2).sort((a,b)=>b.flagged-a.flagged)
 const week=rows.filter(r=>r.item.key>=start&&r.item.key<=now)
 const last=rows.filter(r=>r.item.key>=previous&&r.item.key<start)
 const weekTempo=list=>average(list.filter(r=>r.tempo!=null).map(r=>r.tempo))
 return {valid,tempo,variation,recurring,week:week.length,last:last.length,current:weekTempo(week),prior:weekTempo(last)}
}

function add(parent,tag,text,cls){
 const el=document.createElement(tag)
 if(text!=null)el.textContent=text
 if(cls)el.className=cls
 parent.append(el)
 return el
}
function select(parent,label,options,value){
 const field=add(parent,'label',label)
 const input=add(field,'select')
 for(const [key,name] of options)input.add(new Option(name,key))
 if(options.some(([k])=>k===value))input.value=value
 return input
}
function trend(root,valid){
 const rows=valid.slice(-20)
 const title=add(root,'div',null,'between')
 add(title,'h3','Swing trend')
 if(rows.length<2){
  add(root,'p','Save two swings with clear timing to see a trend.')
  return
 }
 const field=select(title,'Measure',[['tempo','Tempo'],['back','Backswing'],['down','Downswing']])
 const plot=add(root,'div',null,'historyPlot')
 const note=add(root,'p')
 function draw(){
  const values=rows.map(r=>r[field.value])
  const fmt=field.value==='tempo'?ratio:seconds
  const min=Math.min(...values),max=Math.max(...values)
  const span=Math.max(max-min,field.value==='tempo'?.2:.04)
  const points=values.map((n,i)=>[12+i*456/(values.length-1),64-92*(n-(min+max)/2)/span])
  plot.innerHTML='<svg viewBox="0 0 480 128" aria-hidden="true"><path d="M12 18H468M12 64H468M12 110H468" stroke="var(--line)"/>'+
   '<polyline fill="none" stroke="currentColor" stroke-width="2.5" points="'+points.join(' ')+'"/>'+
   points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="currentColor"><title>'+fmt(values[i])+'</title></circle>').join('')+'</svg>'
  note.textContent=date(rows[0].item.key)+' · '+fmt(values[0])+' → '+date(rows.at(-1).item.key)+' · '+fmt(values.at(-1))+
   '. Range '+fmt(min)+' to '+fmt(max)+' across the last '+rows.length+' clear swings in save order.'
 }
 field.onchange=draw
 draw()
}

export function renderHistory(root,items,onBest,onReview){
 const previous=root.querySelector('.historyFilter select')?.value
 root.classList.add('swingHistory')
 root.replaceChildren()
 if(!items.length){
  add(root,'h2','Your first swing starts the chart')
  add(root,'p','Analyze a clip and choose Save swing. Your history stays in this browser.')
  return
 }
 const all=items.map(historyRow).sort((a,b)=>a.item.key-b.item.key)
 const clubs=[...new Set(items.map(x=>x.club))].sort()
 const header=add(root,'div',null,'between historyFilter')
 add(header,'h2','Practice history')
 const club=select(header,'Club',[['','All clubs'],...clubs.map(c=>[c,c])],previous)
 const body=add(root,'div')
 function draw(){
  body.replaceChildren()
  const rows=all.filter(r=>!club.value||r.item.club===club.value)
  const s=summarize(rows)
  const grid=add(body,'div',null,'historyGrid')
  trend(add(grid,'section'),s.valid)
  const week=add(grid,'section')
  add(week,'h3','Last 7 days')
  add(week,'strong',s.week+' saved · '+s.last+' the week before','historyValue')
  add(week,'p','Average tempo '+ratio(s.current)+' this week and '+ratio(s.prior)+' the week before.')
  add(week,'h3','Tempo consistency')
  add(week,'p',s.variation==null?'Save three clear swings to measure consistency.':
   s.variation.toFixed(1)+'% variation across '+s.valid.length+' swings. Lower means steadier timing. This is the standard deviation divided by the average tempo.')
  const stats=add(grid,'section')
  add(stats,'h3','Club averages')
  const table=add(stats,'table')
  const headings=add(add(table,'thead'),'tr')
  for(const name of ['Club','Clear','Tempo','Down'])add(headings,'th',name).scope='col'
  const tbody=add(table,'tbody')
  for(const name of clubs){
   const group=rows.filter(r=>r.item.club===name)
   if(!group.length)continue
   const clear=group.filter(r=>r.tempo!=null)
   const tr=add(tbody,'tr')
   add(tr,'th',name).scope='row'
   add(tr,'td',clear.length+'/'+group.length)
   add(tr,'td',ratio(average(clear.map(r=>r.tempo))))
   add(tr,'td',seconds(average(clear.map(r=>r.down))))
  }
  add(stats,'p','Only swings with clear timing count toward averages. Down is the downswing time.')
  const recurring=add(grid,'section')
  add(recurring,'h3','Recurring flags')
  if(!s.recurring.length)add(recurring,'p','A flag appears here after two swings with the same possible fault.')
  else{
   for(const c of s.recurring){
    const line=add(recurring,'div',null,'between historyLine')
    add(line,'span',c.title)
    add(line,'strong',c.flagged+' of '+c.total)
   }
   add(recurring,'p','Counts include only swings where the camera angle and tracking supported that check.')
  }
  const best=rows.filter(r=>r.item.best)
  add(body,'h3','Personal bests · '+best.length)
  if(!best.length)add(body,'p','Mark a swing you want to repeat. You can choose more than one.')
  const list=add(body,'div')
  for(const {item,tempo} of [...rows].reverse().sort((a,b)=>Number(!!b.item.best)-Number(!!a.item.best))){
   const line=add(list,'div',null,'historySwing')
   const info=add(line,'div')
   add(info,'strong',item.file?.name||item.club)
   add(info,'p',[new Date(item.key).toLocaleDateString(),item.club,item.view,tempo==null?'Check timing':ratio(tempo)+' tempo'].join(' · '))
   const mark=add(line,'button',item.best?'Personal best':'Mark best')
   mark.setAttribute('aria-pressed',String(!!item.best))
   mark.onclick=()=>onBest(item)
   add(line,'button','Review').onclick=()=>onReview(item)
  }
 }
 club.onchange=draw
 draw()
}
