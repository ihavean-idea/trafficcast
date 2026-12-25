import assert from 'node:assert/strict'
import pages from './dist/data/pages.js'
import {csv,validate,analyze,predict} from './dist/model.js'
for(const [title,rows] of Object.entries(pages)){
 const {test,future,mae,baseline}=analyze(rows)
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
assert.deepEqual(...[sample,changed].map(a=>analyze(a).test.slice(0,7).map(r=>r.value)))
