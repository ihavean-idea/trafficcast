export const day=86400000
export const iso=ms=>new Date(ms).toISOString().slice(0,10)
export const sum=a=>a.reduce((s,x)=>s+x,0)
const mean=a=>sum(a)/a.length
export function validate(rows){
 if(rows.length<180||rows.length>4000)throw Error('Use 180 to 4,000 daily observations.')
 let last
 for(const [date,v] of rows){
  const time=Date.parse(date)
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(time)||iso(time)!==date||time>Date.now())throw Error('Invalid or future date: '+date)
  if(last!==undefined&&time-last!==day)throw Error('Expected '+iso(last+day)+' after '+iso(last)+'. Check gaps or duplicates.')
  if(!Number.isSafeInteger(v)||v<0||v>1e10)throw Error('Invalid count on '+date)
  last=time
 }
 return rows
}
export function csv(text){
 const lines=text.trim().split(/\r?\n/)
 if(!/^date\s*,\s*views$/i.test(lines.shift().trim()))throw Error('The first row must be date,views')
 return validate(lines.map((line,i)=>{
  const fields=line.split(',').map(s=>s.trim().replace(/^"(.*)"$/,'$1'))
  if(fields.length!==2||!/^\d+$/.test(fields[1]))throw Error('Check CSV row '+(i+2))
  return [fields[0],Number(fields[1])]
 }).sort((a,b)=>a[0].localeCompare(b[0])))
}
// At all seven horizons, inputs stop no later than the forecast origin.
function feature(y,t,start){
 const lag=[7,14,21,28].map(k=>y[t-k])
 const base=mean(lag)
 const week=k=>mean(y.slice(t-13-k,t-6-k))
 const recent=week(0),prev=week(7)
 const season=(start/day+t)*2*Math.PI/365.25
 const x=[...lag.map(l=>l-base),recent-base,recent-prev,prev-week(14),
  Math.max(...lag)-Math.min(...lag),mean(y.slice(t-9,t-6))-recent,
  new Date(start+t*day).getUTCDay(),Math.sin(season),Math.cos(season),base]
 return {x,base}
}
// Histogram gradient boosting. Quantile bins are learned inside each fold.
function fit(rows,y){
 const n=y.length,indices=Array.from({length:n},(_,i)=>i)
 const cuts=rows[0].x.map((_,j)=>{
  const sorted=rows.map(r=>r.x[j]).sort((a,b)=>a-b)
  return [...new Set(Array.from({length:23},(_,b)=>sorted[Math.floor(n*(b+1)/24)]))]
 })
 const encode=r=>r.x.map((v,j)=>{let i=0;while(v>cuts[j][i])i++;return i})
 const bins=rows.map(encode),res=y.map((v,i)=>v-rows[i].base)
 const trees=[]
 function grow(ids,depth){
  let s=0
  for(const i of ids)s+=res[i]
  const size=ids.length
  let best=s*s/size+1e-6,split
  if(depth&&size>=24){
   const count=new Int32Array(24),ss=new Float64Array(24)
   for(let j=0;j<cuts.length;j++){
    count.fill(0);ss.fill(0)
    for(const i of ids){const b=bins[i][j];count[b]++;ss[b]+=res[i]}
    let left=0,l=0
    for(let b=0;b<cuts[j].length;b++){
     left+=count[b];l+=ss[b]
     if(left<12||size-left<12)continue
     const gain=l*l/left+(s-l)**2/(size-left)
     if(gain>best){best=gain;split=[j,b]}
    }
   }
  }
  if(!split){
   const delta=.075*s/(size+3)
   for(const i of ids)res[i]-=delta
   return ()=>delta
  }
  const [j,b]=split,L=[],R=[]
  for(const i of ids)(bins[i][j]<=b?L:R).push(i)
  const a=grow(L,depth-1),c=grow(R,depth-1)
  return x=>x[j]<=b?a(x):c(x)
 }
 for(let i=0;i<40;i++)trees.push(grow(indices,3))
 return r=>{
  const x=encode(r)
  return Math.max(0,Math.round(Math.expm1(r.base+sum(trees.map(tree=>tree(x))))))
 }
}
export function predict(rows){
 const y=rows.map(r=>Math.log1p(r[1])),start=Date.parse(rows[0][0])
 const data=Array.from({length:y.length-28},(_,i)=>feature(y,i+28,start))
 const model=fit(data,y.slice(28))
 return Array.from({length:7},(_,i)=>model(feature(y,y.length+i,start)))
}
export const names={auto:'Adaptive',trees:'Boosted trees',ridge:'Ridge AR',median:'Weekday median',baseline:'Repeat last week'}
const keys=Object.keys(names).slice(1)
const median=a=>{
 const s=a.slice().sort((a,b)=>a-b)
 return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2
}
// Fit all seven direct horizons together with a single regularized Gram matrix.
// Each row uses the last 14 log counts centered on their local mean.
export function ridge(y){
 const p=14
 const gram=Array.from({length:p},(_,i)=>Float64Array.from({length:p+7},(_,j)=>i===j?2:0))
 function windowAt(t){
  const x=y.slice(t-p,t),level=mean(x)
  return {x:x.map(v=>v-level),level}
 }
 for(let t=p;t+7<=y.length;t++){
  const {x,level}=windowAt(t)
  for(let i=0;i<p;i++){
   for(let j=0;j<p;j++)gram[i][j]+=x[i]*x[j]
   for(let h=0;h<7;h++)gram[i][p+h]+=x[i]*(y[t+h]-level)
  }
 }
 // Gauss-Jordan elimination. Positive diagonal penalty ensures full rank.
 for(let i=0;i<p;i++){
  const pivot=gram[i][i]
  for(let k=i;k<p+7;k++)gram[i][k]/=pivot
  for(let j=0;j<p;j++)if(i!==j){
   const factor=gram[j][i]
   for(let k=i;k<p+7;k++)gram[j][k]-=factor*gram[i][k]
  }
 }
 const {x,level}=windowAt(y.length)
 return Array.from({length:7},(_,h)=>Math.round(Math.max(0,Math.expm1(Math.min(25,level+sum(x.map((v,j)=>v*gram[j][p+h])))))))
}
function candidates(rows){
 const y=rows.map(r=>r[1])
 return {baseline:y.slice(-7),median:Array.from({length:7},(_,h)=>Math.round(median([7,14,21,28].map(k=>y[y.length-k+h])))),
  trees:predict(rows),ridge:ridge(y.map(Math.log1p))}
}
const mae=(rows,key)=>mean(rows.map(r=>Math.abs(r.actual-r[key])))
function choose(history){
 const recent=history.slice(-28)
 return keys.slice().sort((a,b)=>mae(recent,a)-mae(recent,b))[0]
}
export function anomalies(rows){
 const alerts=[]
 for(let i=rows.length-56;i<rows.length;i++){
  const prior=Array.from({length:8},(_,k)=>Math.log1p(rows[i-7*(k+1)][1]))
  const center=median(prior),scale=Math.max(.12,1.4826*median(prior.map(v=>Math.abs(v-center))))
  const score=(Math.log1p(rows[i][1])-center)/scale
  if(Math.abs(score)>=3.5)alerts.push({date:rows[i][0],actual:rows[i][1],expected:Math.round(Math.expm1(center)),score})
 }
 return alerts.reverse()
}
// Calendar dates in the viewer's time zone. Wikimedia observation labels stay UTC.
export function calendarDate(now=new Date()){
 return iso(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()))
}
export function analyze(rows,today=null){
 validate(rows)
 const history=[]
 // Four unscored weeks initialize selection, then eight untouched weekly evaluations.
 for(let end=rows.length-84;end<rows.length;end+=7){
  const outputs=candidates(rows.slice(0,end))
  const pick=history.length>=28?choose(history):null
  for(let h=0;h<7;h++){
   const [date,actual]=rows[end+h],r={date,actual,pick}
   for(const key of keys)r[key]=outputs[key][h]
   if(pick)r.auto=r[pick]
   history.push(r)
  }
 }
 const test=history.slice(-56),pick=choose(history),outputs=candidates(rows)
 // Keep forecasts anchored to the real observations. Roll each method forward
 // separately through the publication gap without altering backtests or alerts.
 const last=Date.parse(rows.at(-1)[0])
 const gap=today?Math.max(0,(Date.parse(today)-last)/day):0
 if(!Number.isInteger(gap)||gap>7)throw Error('Traffic data is too old for a current forecast. Retry when Wikimedia is available.')
 const bridges={}
 for(const key of keys){
  bridges[key]=outputs[key].slice(0,gap).map((value,i)=>[iso(last+(i+1)*day),value])
  if(gap)outputs[key]=candidates(rows.concat(bridges[key]))[key]
 }
 bridges.auto=bridges[pick]
 outputs.auto=outputs[pick]
 const metrics={}
 for(const k in names){
  const residuals=test.map(r=>r[k]-r.actual)
  const q=test.map(r=>Math.abs(Math.log1p(r.actual)-Math.log1p(r[k]))).sort((a,b)=>a-b)[45]
  const future=outputs[k].map((value,i)=>({
   date:iso(last+day*(gap+i+1)),value,
   low:Math.max(0,Math.floor((1+value)*Math.exp(-q)-1)),high:Math.ceil((1+value)*Math.exp(q)-1)
  }))
  metrics[k]={bridge:bridges[k],mae:mae(test,k),rmse:Math.sqrt(mean(residuals.map(v=>v*v))),bias:mean(residuals),recent:mae(history.slice(-28),k),future}
 }
 return {test,metrics,pick,alerts:anomalies(rows),shift:levelShift(rows)}
}
export function view(run,key='auto'){
 const {test,metrics}=run
 return {...run,...metrics[key],baseline:metrics.baseline.mae,test:test.map(r=>({...r,value:r[key]}))}
}

// Compare weekly log levels. Enumerate all 12 choose 4 allocations so the
// diagnostic is deterministic and does not break up weekday cycles.
export function levelShift(rows){
 const log=rows.slice(-84).map(r=>Math.log1p(r[1]))
 const weeks=Array.from({length:12},(_,i)=>mean(log.slice(i*7,i*7+7)))
 const total=sum(weeks)
 const contrast=s=>s/4-(total-s)/8
 const observed=contrast(sum(weeks.slice(-4)))
 let extreme=0,count=0
 for(let a=0;a<9;a++)for(let b=a+1;b<10;b++)
  for(let c=b+1;c<11;c++)for(let d=c+1;d<12;d++){
   const delta=contrast(weeks[a]+weeks[b]+weeks[c]+weeks[d])
   if(Math.abs(delta)>=Math.abs(observed)-1e-10)extreme++
   count++
  }
 return {change:Math.expm1(observed)*100,p:extreme/count}
}
