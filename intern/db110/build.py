"""Build only from a checked SQLite snapshot. No database or key in Pages."""
import base64,gzip,json,re
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from migrate import HERE, Import, digest, export, open_db, require
from audit import audit
import module_store

def snapshot(src,ft,out,index,info,public,sources):
    raw={}
    for item in index['files']:
        name=item['file']
        require(Path(name).name==name and name.endswith('.json'),'Quelldatei')
        content=json.dumps(sources[item['city']][1],ensure_ascii=False,separators=(',',':'),allow_nan=False).encode()
        require(content==(src/name).read_bytes(),'SQLite und Veröffentlichung weichen ab')
        require(digest(content)==item['sha256'],'Quellhash')
        raw['repo/source/'+name]=content
    for name in ('calendar.local','flows.local','calendars','kreis2026'):
        raw['intern/'+name+'.json']=(HERE.parent/(name+'.json')).read_bytes()
    for county in (ft/'kreis.json',out.parent/'kreis.json'):
        if county.exists():
            raw['intern/kreis2026.json']=county.read_bytes()
            break
    for module in module_store.MODULES:
        raw['intern/'+module+'.json']=json.dumps(module_store.load(module),ensure_ascii=False).encode()
    raw['pdf/pilot.json']=json.dumps(info['pilot']).encode()
    raw['packed/records.bin']=(ft/info['records']).read_bytes()
    raw['pdf/records-2026.json']=gzip.decompress(raw['packed/records.bin'])
    require(len(json.loads(raw['pdf/records-2026.json'])[1])==info['docs'],'PDF-Anzahl')
    for item in json.loads(out.with_name('archives15.json').read_bytes()):
        h=item['digest']
        y=int(item['year'])
        require(re.fullmatch('[a-f0-9]{64}',h) and 2022<=y<=2025,'Archiv')
        blob=(public/('archiv-'+h+'.bin')).read_bytes()
        require(digest(blob)==h,'Archivhash')
        buf=AESGCM(base64.b64decode(item['key'],validate=True)).decrypt(
            blob[:12],blob[12:],f'RatsRadar-Archiv-{y}-v1'.encode())
        end=4+int.from_bytes(buf[:4],'big')
        meta=json.loads(buf[4:end])
        records=gzip.decompress(buf[end:][slice(*meta['offsets'][meta['records']])])
        require(meta['year']==y and len(json.loads(records)[1])==item['docs'],'Archivinhalt')
        raw[f'pdf/records-{y}.json']=records
    require(all(f'pdf/records-{y}.json' in raw for y in range(2022,2027)),'Archiv fehlt')
    db=open_db()
    try:
        with db:
            report=Import(db,index['date']).load(raw)
        audit(db)
        result=export(db,report['run'])
        require(result==raw,'SQLite-Export')
        print('SQLite 1.11 geprüft',len(index['files']),'Ratsquellen')
        return result
    finally:
        db.close()
