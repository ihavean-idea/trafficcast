"""Refresh the real, offline-capable demonstration series from Wikimedia."""
import json,datetime as dt,pathlib,subprocess
end=dt.datetime.now(dt.timezone.utc).date()-dt.timedelta(days=2)
data={}
for name in ('Machine_learning','Indian_Premier_League','Python_(programming_language)','Mumbai'):
    url=f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/{name}/daily/20240101/{end:%Y%m%d}'
    rows=json.loads(subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','25','-A','TrafficCast/1.0 (educational forecasting demo)',url]))['items']
    series=[[dt.datetime.strptime(r['timestamp'][:8],'%Y%m%d').date().isoformat(),r['views']] for r in rows]
    data[name.replace('_',' ')]=series
    print(name,len(rows),series[-1],flush=True)
pathlib.Path('dist/data/pages.js').write_text('export default '+json.dumps(data,separators=(',',':'))+';\n')
