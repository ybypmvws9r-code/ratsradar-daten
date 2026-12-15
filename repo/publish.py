"""Generate a consistent, cacheable data release. No theme files are written."""
from pathlib import Path
import hashlib, json, datetime, os
from urllib.parse import urlsplit
from trends import generate

def encode(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
def load(path):
    return json.loads(Path(path).read_text())
def read_sources():
    sources={}
    for f in sorted(Path('source').glob('*.json')):
        rows=load(f)
        assert rows and rows[0][0] not in sources
        for r in rows:
            assert len(r) in (8,9) and r[0]==rows[0][0] and r[3] and r[4]>=2022
            assert urlsplit(r[5]).scheme=='https' and urlsplit(r[5]).hostname
            assert not r[6] and not r[7]
            if len(r)>8 and r[8]:assert datetime.date.fromisoformat(r[8]).year==r[4]
        sources[rows[0][0]]=(f,rows)
    assert len(sources)>=33
    return sources

def publish(folder='public'):
    out=Path(folder); out.mkdir(exist_ok=True,parents=True)
    def write(label,obj):
        content=encode(obj)
        digest=hashlib.sha256(content).hexdigest()
        filename=label+'-'+digest[:16]+'.json'
        if not (out/filename).exists():(out/filename).write_bytes(content)
        return {'file':filename,'sha256':digest}
    sources=read_sources()
    status=load('status.json') if Path('status.json').exists() else {}
    records=[];files=[]
    for city,(f,rows) in sources.items():
        records.extend(rows)
        files.append(dict(write(f.stem,rows),city=city,count=len(rows),**status.get(city,{})))
    date=max(['2026-12-14']+[a['checked'] for a in files if 'checked' in a])
    years=list(range(2022,max(r[4] for r in records)+1))
    comparison=years.copy()
    while True:
        stats,changes=generate(records,comparison)
        if len(stats[1])>=2 or len(comparison)<=5:break
        comparison.pop()
    assert stats[1] and sum(stats[0])>0
    index=dict(schema=1,date=date,years=years,comparison=comparison,files=files,analysis=write('analyse',[stats,changes]))
    tmp=out/'index.tmp';tmp.write_bytes(encode(index));tmp.replace(out/'index.json')
    print(len(records),'Einträge,',len(files),'Kommunen, Vergleichsgruppe',len(stats[1]))
if __name__=='__main__':publish()
