// Keep media seeks and saved markers in source seconds. Only the analysis
// clock and reported durations use the real elapsed time.
export function factor(n){
 if(n==null)return 1
 if(!Number.isFinite(+n)||+n<1||+n>32)throw Error('Enter a slowdown between 1 and 32.')
 return +n
}
export function seconds(item,t,digits=2){
 return ((t-item.start)/factor(item.speedFactor)).toFixed(digits)
}
export function realFrames(frames,speed){
 const rate=factor(speed)
 return rate===1?frames:frames.map(({t,p})=>({t:t/rate,p}))
}
