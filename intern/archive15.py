"""Yearly filtered word/page indexes. Raw downloads stay on the ephemeral runner."""
import base64, json, os, sys, secrets, hashlib, gzip, struct
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

YEARS=range(2025,2021,-1)
def aad(year):
    return f'RatsRadar-Archiv-{year}-v1'.encode()

def seal(key,raw,year):
    iv=secrets.token_bytes(12)
    return iv+AESGCM(key).encrypt(iv,raw,aad(year))

def pack(folder,year):
    info=json.loads((folder/'status.json').read_text())
    refs,docs=json.loads(gzip.decompress((folder/info['records']).read_bytes()))
    if not docs or any(d[-1] for d in docs) or any(r[4]!=year for r in refs):
        raise ValueError('Unzulässige Archivdaten')
    if info['covered'] < .70*info['rows']:
        raise ValueError('Unter 70 Prozent der Vorgänge erschlossen')
    info.pop('pilot',None)
    info['year']=year
    payload=bytearray()
    info['offsets']={}
    for name in [info['records'],info['vocabulary'],*info['blocks']]:
        start=len(payload)
        payload.extend((folder/name).read_bytes())
        info['offsets'][name]=[start,len(payload)]
    header=json.dumps(info,separators=(',',':')).encode()
    return struct.pack('>I',len(header))+header+payload

def build(tmp,year,key):
    import catalog,fetch,indexer,ocr
    rows=[r for p in sorted(Path('source').glob('*.json')) for r in json.loads(p.read_text())
          if r[4]==year and r[1]!='Nur Tagesordnungstitel']
    if not rows:raise ValueError('Keine Vorgänge')
    banned=set(Path(__file__).with_name('exclude.txt').read_text().splitlines())
    print('Archiv',year,len(rows),'Vorgänge',flush=True)
    fetch.run([catalog.page(r[5]) for r in rows if r[5] not in banned and catalog.page(r[5])],False)
    links=catalog.catalog(rows)
    safe=[u for u,(_,ids) in links.items() if u not in banned and not any(rows[i][5] in banned for i in ids)]
    fetch.run(safe)
    ocr.run(rows,budget=900)
    # This process builds a single historical year, with no current-year case studies.
    indexer.rows_of=lambda _:rows
    indexer.county_scan=lambda *args:None
    indexer.gazettes=lambda _: {}
    out=tmp/'archive-index'
    indexer.build(None,out)
    (tmp/f'rr15-{year}.enc').write_bytes(seal(key,pack(out,year),year))

def publish(tmp,key):
    entries=[]
    for y in YEARS:
        path=tmp/f'rr15-{y}.enc'
        if not path.exists():continue
        b=path.read_bytes()
        raw=AESGCM(key).decrypt(b[:12],b[12:],aad(y))
        n=struct.unpack('>I',raw[:4])[0]
        meta=json.loads(raw[4:n+4])
        if meta['year']!=y:raise ValueError('Archivjahr')
        # Separate random per-publication key, only embedded inside the locked application.
        session=secrets.token_bytes(32)
        body=seal(session,raw,y)
        digest=hashlib.sha256(body).hexdigest()
        (Path('public')/f'archiv-{digest}.bin').write_bytes(body)
        entries.append(dict(year=y,size=len(body),digest=digest,key=base64.b64encode(session).decode(),
                            **{k:meta[k] for k in ('rows','covered','docs','pages','stamp')}))
        print(y,meta['docs'],'PDFs',meta['covered'],'erschlossene Vorgänge')
    (tmp/'archives15.json').write_text(json.dumps(entries))

if __name__=='__main__':
    tmp=Path(os.environ['RUNNER_TEMP'])
    key=base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)
    if len(key)!=32:raise ValueError('Schlüssel')
    if sys.argv[1]=='publish':publish(tmp,key)
    else:
        year=int(sys.argv[1])
        if year not in YEARS:raise ValueError('Archivjahr')
        build(tmp,year,key)
