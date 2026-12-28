import {analyze} from './model.js'
self.onmessage=({data})=>{
 try{self.postMessage({run:analyze(data.rows,data.today)})}
 catch(e){self.postMessage({error:e.message})}
}
