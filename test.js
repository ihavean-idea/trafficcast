import assert from 'node:assert/strict'
import pages from './dist/data/pages.js'
import {csv,validate,analyze,predict,view,anomalies} from './dist/model.js'
for(const [title,rows] of Object.entries(pages)){
 const {test,future,mae,baseline}=view(analyze(rows),'trees')
 console.log(title,rows.length,mae,baseline,(100*(1-mae/baseline)).toFixed(2)+'%')
 assert.equal(future.length,7)
 assert.equal(test.length,56)
 assert(future.every(r=>r.low>=0&&r.low<=r.value&&r.value<=r.high))
 assert.deepEqual(test.slice(-7).map(r=>r.value),predict(rows.slice(0,-7)))
 assert.deepEqual(test.map(r=>r.baseline),rows.slice(-63,-7).map(r=>r[1]))
}
const sample=pages.Mumbai.slice(0,180)
assert.throws(()=>validate([...sample,sample.at(-1)]))
assert.throws(()=>validate(sample.slice(1)))
assert.throws(()=>csv('date,views\n2020-01-01,-1'))
assert.deepEqual(csv('date,views\n'+sample.join('\n')),sample)
assert.deepEqual(predict(sample.map(([date])=>[date,0])),Array(7).fill(0))
const changed=sample.map(([d,v],i)=>[d,i<124?v:1000000])
assert.deepEqual(...[sample,changed].map(a=>analyze(a).test.slice(0,7).map(r=>r.auto)))
const series=pages.Mumbai
const run=analyze(series)
const lastWeek=analyze(series.slice(0,-7))
assert.equal(run.test.at(-1).pick,lastWeek.pick)
assert.deepEqual(run.test.slice(-7).map(r=>r.auto),lastWeek.metrics.auto.future.map(r=>r.value))
for(const m of Object.values(run.metrics)){
 assert(m.rmse>=m.mae-1e-8)
 assert(m.future.every(r=>Number.isFinite(r.high)&&r.low<=r.value&&r.high>=r.value))
}
const flat=sample.map(([d])=>[d,50])
assert.equal(view(analyze(flat)).mae,0)
flat.at(-1)[1]=5000
assert.equal(anomalies(flat)[0].actual,5000)
console.log('Forecast alignment, temporal isolation and spike checks passed')
import {levelShift} from './dist/model.js'
const stable=sample.map(([d])=>[d,100])
assert.equal(levelShift(stable).p,1)
const shifted=stable.map(([d,x],i)=>[d,i>=152?300:x])
assert(levelShift(shifted).p<.05)
assert(levelShift(shifted).change>190)
console.log('Constant series and sustained level shift checks passed')

import {lookup,articleName} from './dist/traffic.js'
assert.equal(articleName('https://en.wikipedia.org/wiki/Machine_learning#History'),'Machine learning')
assert.equal(articleName('  New___York City  '),'New York City')
for(const value of ['   ','A|B','https://example.com/wiki/A'])assert.throws(()=>articleName(value))
let requests=[]
const resolved=await lookup('Youtube',async url=>{
 requests.push(url)
 return {ok:true,json:async()=>requests.length===1?{query:{pages:[{title:'YouTube',ns:0,pageid:3524766}]}}:{items:[{timestamp:'2026122300',views:39326}]}}
},Date.UTC(2026,11,25))
assert.equal(resolved.title,'YouTube')
assert.deepEqual(resolved.rows,[['2026-12-23',39326]])
assert(requests[1].includes('/YouTube/daily/'))
assert(requests[1].endsWith('/20261224'), 'Request the most recent complete UTC day')
const boundary=await lookup('Mumbai',async(url,options)=>{
 assert.equal(options.cache,'no-cache')
 if(url.includes('w/api.php'))return {ok:true,json:async()=>({query:{pages:[{title:'Mumbai',ns:0,pageid:1}]}})}
 assert(url.endsWith('/20261231'))
 return {ok:true,json:async()=>({items:[{timestamp:'2026123100',views:10}]})}
},Date.UTC(2027,0,1,0,1))
assert.deepEqual(boundary.rows,[['2026-12-31',10]])
await assert.rejects(lookup('missing',async()=>({ok:true,json:async()=>({query:{pages:[{missing:true}]}})})),/No matching/)
await assert.rejects(lookup('A',async()=>({ok:false})),/verify/)
console.log('Canonical page resolution, links and missing articles passed')

const realCsv=['date,views',...pages.Mumbai].join('\r\n')
assert.deepEqual(analyze(csv(realCsv)),run)
assert.throws(()=>csv(realCsv+'\r\n'+pages.Mumbai.at(-1)),/duplicate/)
assert.throws(()=>csv(['date,views',...pages.Mumbai.slice(0,10),...pages.Mumbai.slice(11)].join('\n')),/gaps/)
assert.throws(()=>csv(realCsv.replace('2024-01-01','2024-02-31')),/Invalid or future/)
assert.deepEqual(csv(['date,views',...sample.slice().reverse()].join('\n')),sample)
console.log('Full CSV forecast parity, duplicate, gap, invalid date and sort checks passed')

import {csvFilename} from './dist/traffic.js'
const instant=Date.UTC(2026,11,25,12,30)
const punjab=csvFilename('Punjab','forecast-auto',instant)
assert.equal(punjab,'punjab-forecast-auto-2026-12-25T12-30-00-000Z.csv')
assert.notEqual(csvFilename('Punjab','forecast-auto',instant),punjab)
assert.match(csvFilename('Punjab, India','backtest-ridge'),/^punjab-india-backtest-ridge-/)
assert.match(csvFilename('My Sales.CSV','forecast-trees'),/^my-sales-forecast-trees-/)
assert.match(csvFilename('पंजाब','forecast-auto'),/^पंजाब-forecast-auto-/)
assert.match(csvFilename('///','sample'),/^traffic-sample-/)
console.log('Descriptive and unique CSV filename tests passed')

import {calendarDate,day,iso} from './dist/model.js'
const observed=pages.Mumbai, origin=Date.parse(observed.at(-1)[0])
const normal=analyze(observed), projected=analyze(observed,'2026-12-28')
assert.equal(calendarDate(new Date(2026,11,28,0,1)), '2026-12-28')
assert.deepEqual(projected.test,normal.test)
for(const key of Object.keys(projected.metrics)){
 const r=view(projected,key)
 assert.deepEqual(r.future.map(f=>f.date),Array.from({length:7},(_,i)=>iso(origin+(6+i)*day)))
 assert.equal(r.bridge.length,5)
 const extended=analyze(observed.concat(r.bridge))
 assert.deepEqual(r.future.map(f=>f.value),view(extended,key==='auto'?projected.pick:key).future.map(f=>f.value))
}
assert.equal(view(normal).future[0].date,'2026-12-24')
assert.throws(()=>analyze(observed,'2027-01-01'),/too old/)
console.log('Publication gap, year rollover, CSV, all methods and stale data checks passed')
