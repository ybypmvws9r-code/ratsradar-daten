"""Encrypted history for incremental agenda updates. Never place the cleartext in Pages."""
from protected_db import MAGIC,read_schedule,schedule,replace
import base64, json, os, gzip, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from hashlib import sha256
root=Path(__file__).parent
path=root/'calendar.enc'
context=b'RatsRadar-calendar-v1'
def save(rows,cipher):
    replace(path,base64.b64encode(schedule(rows,cipher,context)))
def cipher():
    return AESGCM(sha256(context+base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)).digest())
def bootstrap_region(rows,password):
    seed=root/'region33.enc'
    current=rows.get('_extra',{}).get('Region Stuttgart',{})
    if current.get('index',{}).get('articles') or not seed.exists() or not password:return False
    from county_index import cipher as derive
    blob=seed.read_bytes()
    region=read_schedule(blob[16:],derive(password,blob[:16]),b'RatsRadar-Region-3.3')['_extra']['Region Stuttgart']
    assert region['index']['articles'] and region['index']['pdfs']
    if current.get('checked','')>region['checked']:
        current['index']=region['index']
    else:
        existing={s['url']:s for s in current.get('sessions',[]) if s.get('items')}
        region['sessions']=[existing.pop(s['url'],s) for s in region['sessions']]
        region['sessions'].extend(existing.values())
        rows.setdefault('_extra',{})['Region Stuttgart']=region
    print('Regionalindex übernommen',len(region['index']['articles']),len(region['index']['pdfs']))
    return True

def fill_missing_times(rows):
    # The pre-duration snapshot has no endTime fields. Retain the reviewed
    # calendar and only enrich exact matches, without importing new sessions.
    local=[(city,m) for city,entry in rows.items() if city!='_extra'
           for m in entry.get('sessions',[])]
    if not local or any(m.get('endTime') for _,m in local):return False
    from calendar_sync import run
    fresh=run({})
    matches={(city,m['url'],m['day']):m for city,entry in fresh.items()
             for m in entry.get('sessions',[]) if m.get('endTime') and not m.get('stale')}
    count=0
    for city,m in local:
        source=matches.get((city,m['url'],m['day']))
        if source and source['body']==m['body'] and source['time']==m['time']:
            m['endTime']=source['endTime']
            count+=1
    print('Bestätigte Endzeiten ergänzt',count)
    return bool(count)

if __name__=='__main__':
    aes=cipher()
    blob=base64.b64decode(path.read_bytes())
    rows=read_schedule(blob,aes,context)
    if bootstrap_region(rows,os.environ.pop('RATSRADAR_PASSWORD','').strip().encode()) or not blob.startswith(MAGIC):
        save(rows,aes)
    if '--refresh' not in sys.argv and fill_missing_times(rows):save(rows,aes)
    if '--refresh' in sys.argv:
        from calendar_sync import run
        new=run(rows)
        from supplement import refresh
        new['_extra']=refresh(new,rows.get('_extra',{}))
        if rows!=new:save(new,aes)
        rows=new
    elif '_extra' not in rows:
        from supplement import refresh
        rows['_extra']=refresh(rows,{})
    (root/'calendar.local.json').write_text(json.dumps(rows,ensure_ascii=False))
    print(sum(bool(r) for r in rows.values()),'gespeicherte Ratstermine')
