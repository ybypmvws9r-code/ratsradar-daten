"""Authenticated annual search indexes only. Never check out the backup branch."""
import base64,gzip,json,os,struct,subprocess,sys
from pathlib import Path
from archive15 import YEARS,aad,AESGCM

def validate(data,key,year):
    raw=AESGCM(key).decrypt(data[:12],data[12:],aad(year))
    size=struct.unpack('>I',raw[:4])[0]+4
    meta=json.loads(raw[4:size])
    if meta['year']!=year or not meta['docs'] or meta['covered']<.7*meta['rows']:
        raise ValueError('Unvollständiges Archiv')
    for name in [meta['records'],meta['vocabulary'],*meta['blocks']]:
        start,end=meta['offsets'][name]
        if not 0<=start<end<=len(raw)-size:
            raise ValueError('Fehlerhafter Index')
    start,end=meta['offsets'][meta['records']]
    rows,docs=json.loads(gzip.decompress(raw[size+start:size+end]))
    if len(rows)!=meta['rows'] or len(docs)!=meta['docs'] or any(r[4]!=year for r in rows) or any(d[-1] for d in docs):
        raise ValueError('Unzulässige Archivdaten')
    return meta

def git(*args,data=None):
    return subprocess.check_output(['git',*args],input=data)

def sync(mode,year,key,stamp,tmp):
    path=tmp/f'rr15-{year}.enc'
    branch=f'refs/heads/rr-archiv-{year}'
    ref=f'{stamp}.enc'
    exists=git('ls-remote','--heads','origin',branch).strip()
    parent=[]
    saved=False
    if exists:
        git('fetch','--quiet','--no-tags','--depth=1','origin',branch)
        head=git('rev-parse','FETCH_HEAD').decode().strip()
        parent=['-p',head]
        if git('ls-tree','--name-only',head,ref).strip():
            path.write_bytes(git('show',head+':'+ref))
            saved=True
        elif mode=='publish':
            raise ValueError('Neue Datenschutzversion noch nicht gesichert')
    if not path.exists():
        if mode=='save' or mode=='publish' and year==2025:
            raise ValueError('Archiv fehlt – Veröffentlichung gestoppt')
        return False
    data=path.read_bytes()
    try:
        meta=validate(data,key,year)
    except Exception:
        if mode!='check':raise
        path.unlink()
        print(f'::warning::{year} erneute Verarbeitung erforderlich')
        return False
    if mode=='save' and not saved:
        blob=git('hash-object','-w','--stdin',data=data).decode().strip()
        tree=git('mktree',data=f'100644 blob {blob}\t{ref}\n'.encode()).decode().strip()
        commit=git('-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com','commit-tree',tree,*parent,'-m',f'Verschlüsselter PDF-Index {year}').decode().strip()
        git('push','origin',commit+':'+branch)
        saved=True
    if mode!='check':
        msg=f"{year} · {meta['docs']} PDFs · {meta['covered']} von {meta['rows']} Vorgängen · "+('Sicherung' if saved else 'Cache')
        print(msg)
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:print(msg+'\n',file=f)
    return True

if __name__=='__main__':
    mode=sys.argv[1]
    key=base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)
    tmp=Path(os.environ['RUNNER_TEMP'])
    for year in YEARS if mode=='publish' else [int(sys.argv[2])]:
        if year not in YEARS:raise ValueError('Archivjahr')
        ready=sync(mode,year,key,os.environ['RR_STAMP'],tmp)
        if mode=='check':
            with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('ready='+str(ready).lower(),file=f)
