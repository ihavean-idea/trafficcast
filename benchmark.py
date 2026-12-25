"""Freeze a separate panel for evaluation. Keep the test dates reproducible."""
import datetime as dt, json, subprocess, pathlib
names='Lucknow London Tokyo Cricket Football Tennis Bitcoin Earth Photosynthesis Mathematics YouTube Christmas'.split()
panel={}
for name in names:
    url=f'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia.org/all-access/user/{name}/daily/20240101/20261223'
    rows=json.loads(subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','25','-A','TrafficCast/2.0 (educational forecasting demo)',url]))['items']
    assert len(rows)==1088 and all(r['timestamp'][:8]==(dt.date(2024,1,1)+dt.timedelta(days=i)).strftime('%Y%m%d') for i,r in enumerate(rows))
    panel[name]=[r['views'] for r in rows]
    print(name,len(rows),flush=True)
pathlib.Path('panel.json').write_text(json.dumps(panel,separators=(',',':'))+'\n')
