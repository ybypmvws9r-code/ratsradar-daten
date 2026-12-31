"""Generate a consistent, cacheable data release. No theme files are written."""
from pathlib import Path
import hashlib, json, datetime, os
from council_db import snapshot
from trends import generate

def encode(o):
    return json.dumps(o,ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
def load(path):
    return json.loads(Path(path).read_text())
def publish(folder='public'):
    out=Path(folder); out.mkdir(exist_ok=True,parents=True)
    def write(label,obj):
        content=encode(obj)
        digest=hashlib.sha256(content).hexdigest()
        filename=label+'-'+digest[:16]+'.json'
        if not (out/filename).exists():(out/filename).write_bytes(content)
        return {'file':filename,'sha256':digest}
    sources,status=snapshot()
    records=[];files=[]
    for city,(f,rows) in sources.items():
        records.extend(rows)
        item=dict(write(f.stem,rows),city=city,count=len(rows),**status.get(city,{}))
        # Persist only evidence from this completed import in the sealed release.
        # UI-only rebuilds reuse this exact index, never a later portal status.
        if city=='Owen' and item.get('error') and os.getenv('RR_OWEN_ARCHIVE'):
            dates=json.loads(os.environ['RR_OWEN_ARCHIVE'])
            if dates and set(dates)<={r[8] for r in rows if len(r)>8}:
                item['archivedAgendas']=dates
        files.append(item)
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
