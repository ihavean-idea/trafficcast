import {lookup,csvFilename} from './traffic.js'
import pages from './data/pages.js'
import {analyze,view,names,sum,csv,calendarDate} from './model.js'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
const date=d=>new Date(d).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})
let series,result,past=false,job=0
function chart(){
 if(!result)return
 const history=series.slice(-28+result.bridge.length).map(([date,actual])=>({date,actual}))
 const gap=result.bridge.map(([date,value])=>({date,value,estimated:true}))
 const data=past?result.test:[...history,...gap,...result.future]
 const w=Math.max(270,$('chart').clientWidth),h=240
 const max=Math.max(1,...data.flatMap(r=>[r.high||0,r.actual||0,r.value||0]))
 const x=i=>50+(w-70)*i/(data.length-1),y=v=>h-15-(h-32)*v/max
 let svg='<defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#46b991" stop-opacity=".24"/><stop offset="100%" stop-color="#46b991" stop-opacity="0"/></linearGradient></defs>'
 for(let i=0;i<=4;i++){
  const v=max*i/4
  svg+='<path stroke="#e4eae6" d="M50 '+y(v)+'H'+(w-20)+'"/><text x="42" y="'+(y(v)+4)+'" text-anchor="end">'+Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(v)+'</text>'
 }
 const points=k=>data.map((r,i)=>r[k]==null?'':x(i)+','+y(r[k])).filter(Boolean)
 const actual=points('actual'),pred=points('value')
 if(!past){
  pred.unshift(actual.at(-1))
  if(gap.length){
   const bridgePoints=pred.slice(0,gap.length+1)
   svg+='<polyline stroke="#b16210" fill="none" stroke-dasharray="5 4" stroke-width="2.6" points="'+bridgePoints.join(' ')+'"/>'
   pred.splice(0,gap.length)
  }
  svg+='<polygon points="'+[...points('high'),...points('low').reverse()].join(' ')+'" fill="#e6dfff"/><path stroke="#a295ca" stroke-dasharray="4 5" d="M'+x(27)+' 10V225"/>'
 }
 svg+='<polygon fill="url(#fill)" points="50,225 '+actual.join(' ')+' '+x(actual.length-1)+',225"/>'
 for(const [p,c] of [[actual,'#138365'],[pred,'#7153cf']])svg+='<polyline stroke="'+c+'" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="'+p.join(' ')+'"/>'
 if(!past)for(let i=28;i<data.length;i++)svg+='<circle cx="'+x(i)+'" cy="'+y(data[i].value)+'" r="3.6" fill="#7153cf" stroke="white"/>'
 const ticks=w<440?3:6
 for(let i=0;i<=ticks;i++){
  const j=Math.round((data.length-1)*i/ticks)
  svg+='<text x="'+x(j)+'" y="250" text-anchor="middle">'+date(data[j].date)+'</text>'
 }
 $('chart').innerHTML='<svg viewBox="0 0 '+w+' 264" fill="#61726e" font-size="12" role="img" aria-label="Daily pageviews and predictions">'+svg+'</svg>'
 function tip(r){$('tip').textContent=[date(r.date),r.actual!=null?'Actual '+fmt(r.actual):'',r.value!=null?(r.estimated?'Gap estimate ':past?'Model ':'Forecast ')+fmt(r.value):'',past?'Last week '+fmt(r.baseline):''].filter(Boolean).join(' · ')}
 let cursor=data.length-1
 tip(data[cursor])
 $('chart').onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault()
  cursor=e.key==='Home'?0:e.key==='End'?data.length-1:Math.min(data.length-1,Math.max(0,cursor+(e.key==='ArrowLeft'?-1:1)))
  tip(data[cursor])
 }
 $('chart').onpointermove=e=>tip(data[Math.min(data.length-1,Math.max(0,Math.round((e.clientX-$('chart').getBoundingClientRect().left-50)/(w-70)*(data.length-1))))])
}
function render(){
 const {future,test,mae,baseline}=result
 const total=sum(future.map(r=>r.value)),last=sum(series.slice(-7).map(r=>r[1]))
 const peak=future.reduce((a,b)=>b.value>a.value?b:a)
 $('expected').textContent=fmt(total)
 $('change').textContent=last?((total>last?'+':'')+fmt(100*(total/last-1))+'% vs last observed week'):'Prior week had zero views'
 $('peak').textContent=fmt(peak.value);$('peakDate').textContent=date(peak.date)
 $('mae').textContent=fmt(mae)
 $('next').setAttribute('aria-pressed',!past);$('past').setAttribute('aria-pressed',past)
 $('gapKey').hidden=past||!result.bridge.length
 $('key').textContent=past?'Past predictions':'Forecast'
 $('shade').hidden=$('range').hidden=past
 $('tableTitle').textContent=past?'Weekly error':'7-day forecast'
 $('export').textContent=past?'Export backtest':'Export CSV'
 const header=past?['Week of','MAE','Prior week MAE']:['Date','Views','Est. range']
 const body=past?Array.from({length:8},(_,i)=>{
  const week=test.slice(i*7,i*7+7)
  return [date(week[0].date)+($('method').value==='auto'?'<small class="picked">'+names[week[0].pick]+'</small>':''),...['value','baseline'].map(k=>fmt(sum(week.map(r=>Math.abs(r[k]-r.actual)))/7))]
 }):future.map(r=>[date(r.date),fmt(r.value),fmt(r.low)+' – '+fmt(r.high)])
 $('table').innerHTML='<table><thead><tr>'+header.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 $('verdict').textContent=$('method').value==='baseline'?'This is the reference forecast. Select another method to compare its error.':mae===baseline?'Both methods had the same error.':baseline?'The model’s error was '+fmt(100*Math.abs(1-mae/baseline))+'% '+(mae<baseline?'lower':'higher')+' than repeating the previous week.':'Repeating the previous week was exact.'
 diagnostics()
 chart()
}
let activeDay,activeArticle
function dateSpan(first,last){
 const label=d=>date(d)+', '+d.slice(0,4)
 return first===last?label(last):(first.slice(0,4)===last.slice(0,4)?date(first):label(first))+' – '+label(last)
}
function freshness(rows,today,source,snapshot){
 const gap=result.bridge
 $('observed').textContent=dateSpan(rows.at(-1)[0],rows.at(-1)[0])+(today?' UTC':'')
 $('bridgeBox').hidden=!gap.length
 $('gapDates').textContent=gap.length?dateSpan(gap[0][0],gap.at(-1)[0]):''
 document.querySelector('.coverage summary').textContent=gap.length?'Data coverage · '+gap.length+' estimated '+(gap.length===1?'day':'days'):'Data coverage'
 const span=dateSpan(result.future[0].date,result.future.at(-1).date)
 $('forecastDates').textContent=(today?'Forecast · ':'CSV forecast · ')+span
 $('horizon').textContent=today?'Today on this device':'Forecast starts after last CSV row'
 $('period').textContent=today?dateSpan(today,today):span
 $('refresh').hidden=!today
 $('source').textContent=(snapshot?'Offline snapshot':source)+' · '+fmt(rows.length)+' days'+(today&&!snapshot?' · Checked '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'')
}
async function load(title,source,get,preserve=false){
 const id=++job
 if(stop){stop();stop=null}
 $('refresh').disabled=true
 $('export').disabled=true
 $('result').setAttribute('aria-busy','true')
 $('status').textContent='Loading data and testing eight weekly forecasts…'
 try{
  const data=await get()
  const rows=Array.isArray(data)?data:data.rows
  const requested=title
  if(!Array.isArray(data))title=data.title
  if(id!==job)return
  const today=source==='Local CSV'?null:calendarDate()
  if(preserve&&result&&series&&rows.at(-1)[0]<series.at(-1)[0])throw Error('The new data ends earlier than the current series.')
  const output=await train(rows,today)
  if(id!==job)return
  activeDay=today
  activeArticle=today?title:null
  run=output
  if(!preserve)$('method').value='auto'
  if(!preserve)$('limit').value=Math.max(1,...rows.slice(-28).map(r=>r[1]))
  series=rows;result=view(run,$('method').value);if(!preserve)past=false
  $('result').hidden=false;$('export').disabled=false
  $('title').textContent=title
  if(source==='Wikimedia API'&&$('query').value.trim()===requested)$('query').value=title
  if(source==='Local CSV')$('query').value=''
  freshness(rows,today,source,data.snapshot)
  $('articleLink').hidden=source==='Local CSV'
  if(source!=='Local CSV')$('articleLink').href='https://en.wikipedia.org/wiki/'+encodeURIComponent(title.replaceAll(' ','_'))
  window.dispatchEvent(new CustomEvent('article',{detail:source==='Local CSV'?null:title}))
  $('status').textContent=''
  render()
 }catch(e){
  if(id===job){
   const message=e.name==='TimeoutError'||e instanceof TypeError?'Connection failed. Try again or choose an example.':e.message
   $('status').textContent=message+(result?' Still showing '+$('title').textContent+'.':'')
  }
 }finally{
  if(id===job){
   $('refresh').disabled=false
   $('export').disabled=!result
   $('result').removeAttribute('aria-busy')
  }
 }
}
function saved(name,preserve=false){
 $('query').value=name
 return load(name,'Wikimedia API',async()=>{
  try{return await lookup(name)}
  catch(error){
   if(!Object.hasOwn(pages,name))throw error
   return {title:name,rows:pages[name],snapshot:true}
  }
 },preserve)
}
$('refresh').onclick=()=>{
 const title=activeArticle
 if(title)load(title,'Wikimedia API',()=>lookup(title),true)
}
function rollover(){
 if(!activeArticle||document.hidden||activeDay===calendarDate()||$('result').hasAttribute('aria-busy'))return
 const title=activeArticle
 activeArticle=null
 $('result').hidden=true
 result=null
 saved(title,true)
}
document.addEventListener('visibilitychange',rollover)
setInterval(rollover,60000)
for(const title of Object.keys(pages)){
 const b=document.createElement('button');b.textContent=title;b.onclick=()=>saved(title);$('presets').append(b)
}
$('form').onsubmit=e=>{
 e.preventDefault()
 const t=$('query').value.trim()
 if(t)load(t,'Wikimedia API',()=>lookup(t))
 else $('status').textContent='Enter an article title or paste an English Wikipedia link.'
}
$('next').onclick=()=>{past=false;render()}
$('past').onclick=()=>{past=true;render()}
$('help').onclick=()=>$('info').showModal()
$('upload').onclick=()=>$('import').showModal()
for(const b of document.querySelectorAll('.close'))b.onclick=()=>b.parentNode.close()
$('file').onchange=e=>{
 const f=e.target.files[0];if(!f)return
 $('import').close();e.target.value=''
 load(f.name,'Local CSV',async()=>{
  if(f.size>500000)throw Error('Use a CSV smaller than 500 KB.')
  return csv(await f.text())
 })
}
function download(title,reportType,lines){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}))
 a.download=csvFilename(title,reportType);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
let run,worker,stop,report
function train(rows,today){
 if(stop)stop()
 return new Promise((resolve,reject)=>{
  const fallback=()=>{try{resolve(analyze(rows,today))}catch(e){reject(e)}}
  try{worker=new Worker('./worker.js',{type:'module'})}catch{fallback();return}
  const task=worker
  stop=()=>{task.terminate();reject(Error('Cancelled'))}
  task.onmessage=({data})=>{
   task.terminate();stop=null
   if(data.error)reject(Error(data.error))
   else resolve(data.run)
  }
  task.onerror=()=>{task.terminate();stop=null;fallback()}
  task.postMessage({rows,today})
 })
}
function grid(headers,rows){
 return '<table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
}
function capacity(){
 const limit=Number($('limit').value)
 const over=result.future.filter(r=>r.value>limit)
 const risk=result.future.filter(r=>r.value<=limit&&r.high>limit)
 $('capacity').textContent=!Number.isSafeInteger(limit)||limit<=0?'Enter a positive whole number.':
 (over.length?'Forecast above limit on '+over.map(r=>date(r.date)).join(', ')+'.':'All seven point forecasts fit.')+
 (risk.length?' Upper estimate exceeds capacity on '+risk.map(r=>date(r.date)).join(', ')+'.':'')
}
$('limit').oninput=capacity
function diagnostics(){
 const k=$('method').value
 const {alerts,metrics,pick,shift}=run
 $('shift').textContent=(shift.p<.05?'Possible level shift':'Level check')+' · '+(shift.change>0?'+':'')+fmt(shift.change)+'% in typical daily views over 4 weeks vs the preceding 8 (p = '+shift.p.toFixed(3)+').'

 $('choice').textContent=k==='auto'?'Selected '+names[pick]+' · '+fmt(metrics[pick].recent)+' MAE over the last 28 days':'Manual selection'
 $('scores').innerHTML=grid(['Method','MAE','RMSE','Bias'],Object.keys(names).sort((a,b)=>metrics[a].mae-metrics[b].mae).map(id=>{
 const m=metrics[id]
 return [id===k?'<b>'+names[id]+'</b>':names[id],fmt(m.mae),fmt(m.rmse),fmt(m.bias)]
 }))
 $('alertCount').textContent=alerts.length+' unusual '+(alerts.length===1?'day':'days')+' in the last 56 days'
 $('alerts').innerHTML=alerts.length?grid(['Date','Actual','Typical','Score'],alerts.map(r=>[date(r.date),fmt(r.actual),fmt(r.expected),fmt(r.score)])):'<p>No spikes or drops crossed the alert threshold.</p>'
 capacity()
}
for(const [id,label] of Object.entries(names))$('method').add(new Option(label,id))
$('method').onchange=()=>{result=view(run,$('method').value);render()}
$('export').onclick=()=>{
 const method=$('method').value
 download($('title').textContent,(past?'backtest-':'forecast-')+method,past?
 ['date,actual,predicted,method,previous_week,trees,ridge,median',...result.test.map(r=>[r.date,r.actual,r.value,method==='auto'?r.pick:method,r.baseline,r.trees,r.ridge,r.median])]:
 ['date,predicted,lower,upper,method',...result.future.map(r=>[r.date,r.value,r.low,r.high,method==='auto'?run.pick:method])])
}
$('bench').onclick=async()=>{
 try{
  report??=await (await fetch('./data/report.json')).json()
  $('panel').innerHTML=grid(['Method','Pooled MAE','Wins','Median gain'],report.summary.map(r=>[names[r.k],fmt(r.mae),r.k==='baseline'?'—':r.wins+'/36',fmt(r.median)+'%']))
  $('report').showModal()
 }catch{$('status').textContent='Could not load benchmark. Please retry.'}
}
$('raw').onclick=()=>download('trafficcast','benchmark',['article,test_end,'+Object.keys(names).join(','),...report.runs.map(r=>[r.name,r.end,...Object.keys(names).map(k=>r.errors[k])])])
$('sample').onclick=()=>download('mumbai','sample',['date,views',...pages.Mumbai])
window.onresize=chart
saved('Machine learning')
