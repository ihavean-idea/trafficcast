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
