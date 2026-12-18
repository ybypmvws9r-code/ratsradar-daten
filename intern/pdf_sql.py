"""One authenticated database per year. Page IDs use the existing document/page encoding."""
import base64, gzip, hashlib, json, os, re, sys, subprocess
from pathlib import Path
from protected_db import AESGCM, connect, replace, require, seal, unlock

def archive(raw):
    end=4+int.from_bytes(raw[:4],'big')
    meta=json.loads(raw[4:end])
    return meta,{k:raw[end+a:end+b] for k,(a,b) in meta['offsets'].items()}

def build(meta,parts):
    db=connect()
    db.executescript("""
    CREATE TABLE blocks(name TEXT PRIMARY KEY, data BLOB NOT NULL);
    CREATE TABLE documents(id INTEGER PRIMARY KEY, label TEXT,url TEXT,pages INTEGER);
    CREATE TABLE refs(id INTEGER PRIMARY KEY, agenda TEXT);
    CREATE TABLE links(document INTEGER REFERENCES documents,ref INTEGER REFERENCES refs,PRIMARY KEY(document,ref)) WITHOUT ROWID;
    CREATE VIRTUAL TABLE page_terms USING fts5(terms,content='',detail=none,columnsize=0,tokenize='unicode61 remove_diacritics 0');
    """)
    db.execute('create table metadata(value text not null)')
    db.execute('insert into metadata values(?)',(json.dumps(meta,ensure_ascii=False),))
    db.executemany('insert into blocks values(?,?)',parts.items())
    def unpack(name):
        return json.loads(gzip.decompress(parts[name]))
    refs,docs=unpack(meta['records'])
    require(len(docs)==meta['docs'] and len(refs)==meta['rows'] and all(not d[-1] for d in docs),'PDF catalog')
    db.executemany('insert into refs values(?,?)',((i,json.dumps(r,ensure_ascii=False)) for i,r in enumerate(refs)))
    for i,(indices,label,url,count,_) in enumerate(docs):
        require(indices and 0<count<65536,'PDF pages')
        db.execute('insert into documents values(?,?,?,?)',(i,label,url,count))
        db.executemany('insert into links values(?,?)',((i,j) for j in indices))
    words=unpack(meta['vocabulary'])
    pages={}
    start=0
    for name in meta['blocks']:
        for hits in unpack(name):
            word=words[start]
            start+=1
            for hit in hits:
                doc,page=divmod(hit,65536)
                require(0<=doc<len(docs) and 0<page<=docs[doc][3],'PDF page reference')
                pages.setdefault(hit,[]).append(word)
    require(start==len(words)==meta['terms'],'Vocabulary size')
    db.executemany('insert into page_terms(rowid,terms) values(?,?)',
                   ((hit,' '.join(pages[hit])) for hit in sorted(pages)))
    db.execute("insert into page_terms(page_terms) values('optimize')")
    db.execute("insert into page_terms(page_terms) values('integrity-check')")
    require(db.execute('select rowid from page_terms where page_terms match ? limit 1',
                       ('"'+next(w for w in words if w.isalpha())+'"',)).fetchone(),'FTS5')
    print(meta['year'],len(docs),'PDFs',len(pages),'Seiten mit Suchbegriffen',len(words),'Begriffe')
    return db

def verified(year,key,meta,parts,path):
    context=f'RatsRadar-PDF-SQL-111-{year}'.encode()
    aes=AESGCM(hashlib.sha256(context+key).digest())
    require(meta['year']==year and len(key)==32,'Year/key')
    require(all(re.fullmatch(r'[a-z0-9-]+\.bin',n) for n in parts),'Index filename')
    require(set(parts)=={meta['records'],meta['vocabulary'],*meta['blocks']},'Index blocks')
    previous=None
    if path.exists():
        db=unlock(path.read_bytes(),aes,context)
        previous=dict(db.execute('select name,data from blocks'))
        db.close()
    if previous==parts:
        return previous
    db=build(meta,parts)
    blob=seal(db,aes,context)
    db.close()
    db=unlock(blob,aes,context)
    restored=dict(db.execute('select name,data from blocks'))
    db.close()
    require(restored==parts and len(blob)<100*1024**2,'PDF export')
    replace(path,blob)
    return restored

BRANCH='refs/heads/rr-sqlite-111'

def git(*args,data=None):
    return subprocess.check_output(['git',*args],input=data).strip()

def restore_branch(tmp):
    folder=tmp/'sqlite111'
    folder.mkdir(mode=0o700)
    if git('ls-remote','--heads','origin',BRANCH):
        git('fetch','-q','--depth=1','--no-tags','origin',BRANCH)
        head=git('rev-parse','FETCH_HEAD').decode()
        (folder/'parent').write_text(head)
        for year in range(2022,2027):
            name=f'{year}.enc'
            (folder/name).write_bytes(subprocess.check_output(['git','show',head+':'+name]))
    return folder

def publish(tmp):
    folder=tmp/'sqlite111'
    parent=(folder/'parent').read_text() if (folder/'parent').exists() else None
    entries=[]
    for year in range(2022,2027):
        name=f'{year}.enc'
        data=(folder/name).read_bytes()
        require(data.startswith(b'RRSQL111'),'Encrypted SQLite required')
        oid=git('hash-object','-w','--stdin',data=data).decode()
        entries.append(f'100644 blob {oid}\t{name}\n')
    tree=git('mktree',data=''.join(entries).encode()).decode()
    if parent and git('rev-parse',parent+'^{tree}').decode()==tree:
        return
    args=['-p',parent] if parent else []
    commit=git('-c','user.name=github-actions[bot]','-c','user.email=41898282+github-actions[bot]@users.noreply.github.com',
               'commit-tree',tree,*args,'-m','RatsRadar 1.11 · verschlüsselte PDF-Datenbanken').decode()
    git('push','origin',commit+':'+BRANCH)
    require(git('ls-remote','origin',BRANCH).split()[0].decode()==commit,'Git verification')

def historical(tmp,key):
    from archive15 import aad,seal as encrypt
    folder=restore_branch(tmp)
    for year in range(2022,2026):
        path=tmp/f'rr15-{year}.enc'
        b=path.read_bytes()
        raw=AESGCM(key).decrypt(b[:12],b[12:],aad(year))
        meta,parts=archive(raw)
        output=verified(year,key,meta,parts,folder/f'{year}.enc')
        end=4+int.from_bytes(raw[:4],'big')
        body=raw[:end]+b''.join(output[n] for n in sorted(meta['offsets'],key=lambda n:meta['offsets'][n][0]))
        require(body==raw,'Archive export')
        # Temporary runner input for archive15.publish, never mutate the original cache.
        replace(path,encrypt(key,body,year))

def current(tmp,key,folder):
    status=json.loads((folder/'status.json').read_bytes())
    names=[status['records'],status['vocabulary'],*status['blocks']]
    require(all(re.fullmatch(r'[a-z0-9-]+\.bin',n) for n in names),'File name')
    external=folder/'external.json'
    if external.exists():
        desc=json.loads(external.read_bytes())
        h=desc['digest']
        require(re.fullmatch('[a-f0-9]{64}',h),'Index digest')
        b=(Path('public')/f'suche-{h}.bin').read_bytes()
        require(hashlib.sha256(b).hexdigest()==h,'Search hash')
        raw=AESGCM(base64.b64decode(desc['key'],validate=True)).decrypt(b[:12],b[12:],b'RatsRadar093')
        parts={n:raw[a:z] for n,(a,z) in desc['offsets'].items()}
        parts[names[0]]=(folder/names[0]).read_bytes()
    else:
        parts={n:(folder/n).read_bytes() for n in names}
    output=verified(2026,key,status,parts,tmp/'sqlite111/2026.enc')
    for n in names:
        if n==names[0] or not external.exists():
            replace(folder/n,output[n])

if __name__=='__main__':
    tmp=Path(os.environ['RUNNER_TEMP'])
    if sys.argv[1]=='publish':
        publish(tmp)
    else:
        key=base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)
        if sys.argv[1]=='archive':
            historical(tmp,key)
        elif sys.argv[1]=='current':
            current(tmp,key,tmp/'ft')
