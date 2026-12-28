import {iso,day} from './model.js'

export function articleName(input){
 let name=input.trim()
 if(/^https?:\/\//i.test(name)){
  const url=new URL(name)
  if(!['en.wikipedia.org','en.m.wikipedia.org'].includes(url.hostname)||!url.pathname.startsWith('/wiki/'))
   throw Error('Use an English Wikipedia article link or a title.')
  name=decodeURIComponent(url.pathname.slice(6))
 }
 name=name.split('#')[0].replace(/[_\s]+/g,' ').trim()
 if(!name||name.includes('|')||name.length>255)throw Error('Enter one English Wikipedia article title.')
 return name
}

export async function lookup(input,fetcher=fetch,now=Date.now()){
 const name=articleName(input)
 const options={cache:'no-cache',signal:AbortSignal.timeout(24000),credentials:'omit',referrerPolicy:'no-referrer'}
 const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',redirects:'1',origin:'*',titles:name})
 const page=await fetcher('https://en.wikipedia.org/w/api.php?'+params,options)
 if(!page.ok)throw Error('Wikipedia could not verify this title. Try again or use an example.')
 const record=(await page.json()).query?.pages?.[0]
 if(!record?.pageid||record.ns!==0||record.redirect)throw Error('No matching English Wikipedia article. Check the spelling or paste its article URL.')
 const title=record.title
 // Ask for the latest complete UTC day. Wikimedia may still be publishing it.
 const end=now-day,stamp=t=>iso(t).replaceAll('-','')
 const url='https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/'+encodeURIComponent(title.replaceAll(' ','_'))+'/daily/'+stamp(end-1094*day)+'/'+stamp(end)
 const response=await fetcher(url,options)
 if(!response.ok)throw Error(response.status===404?'No traffic history for this article.':'Wikimedia returned '+response.status+'. Try an example.')
 const rows=(await response.json()).items.map(r=>[r.timestamp.slice(0,4)+'-'+r.timestamp.slice(4,6)+'-'+r.timestamp.slice(6,8),r.views])
 if(!rows.length)throw Error('No pageviews found.')
 return {title,rows}
}

// Keep repeated clicks distinct even if the browser rounds its clock.
let lastExport = 0
export function csvFilename(title, report, now = Date.now()) {
 const clean = title.normalize('NFC').replace(/\.csv$/i, '').toLowerCase()
   .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
 const slug = Array.from(clean).slice(0, 44).join('').replace(/-$/, '') || 'traffic'
 lastExport = Math.max(now, lastExport + 1)
 const stamp = new Date(lastExport).toISOString().replace(/[:.]/g, '-')
 return slug + '-' + report + '-' + stamp + '.csv'
}
