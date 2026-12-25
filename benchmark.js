import {readFileSync,writeFileSync} from 'node:fs'
import {analyze,names,day,iso,sum} from './dist/model.js'
const panel=JSON.parse(readFileSync('panel.json'))
const runs=[]
for(const [name,values] of Object.entries(panel)){
 const rows=values.map((v,i)=>[iso(Date.UTC(2024,0,1)+day*i),v])
 for(const offset of [336,168,0]){
  const sample=rows.slice(0,rows.length-offset)
  const {metrics,test}=analyze(sample)
  const errors=Object.fromEntries(Object.keys(names).map(k=>[k,metrics[k].mae]))
  runs.push({name,end:sample.at(-1)[0],errors,choices:test.filter((_,i)=>i%7===0).map(r=>r.pick)})
 }
}
const summary=Object.keys(names).map(k=>{
 const mae=sum(runs.map(r=>r.errors[k]))/runs.length
 const wins=runs.filter(r=>r.errors[k]<r.errors.baseline).length
 const medianGain=runs.map(r=>100*(1-r.errors[k]/r.errors.baseline)).sort((a,b)=>a-b)
 return {k,mae,wins,median:(medianGain[17]+medianGain[18])/2}
})
console.table(summary)
writeFileSync('dist/data/report.json',JSON.stringify({summary,runs},null,2)+'\n')
