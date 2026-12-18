"""Authenticated SQLite snapshots. Cleartext databases live in memory only."""
import gzip, hashlib, json, os, sqlite3
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

MAGIC=b'RRSQL111'
ROOT=Path(__file__).resolve().parent

def require(test,reason):
    if not test:
        raise ValueError(reason)

def connect():
    db=sqlite3.connect(':memory:')
    db.execute('pragma temp_store=memory')
    db.execute('pragma user_version=111')
    return db

def check(db):
    require(db.execute('pragma user_version').fetchone()==(111,),'SQL version')
    require(db.execute('pragma integrity_check').fetchall()==[('ok',)],'SQL integrity')
    require(not db.execute('pragma foreign_key_check').fetchall(),'SQL links')

def unlock(blob,aes,context):
    require(blob.startswith(MAGIC),'SQL format')
    db=connect()
    db.deserialize(gzip.decompress(aes.decrypt(blob[8:20],blob[20:],MAGIC+context)))
    check(db)
    return db

def seal(db,aes,context):
    db.commit()
    check(db)
    iv=os.urandom(12)
    raw=db.serialize()
    blob=MAGIC+iv+aes.encrypt(iv,gzip.compress(raw,3,mtime=0),MAGIC+context)
    restored=unlock(blob,aes,context)
    require(restored.serialize()==raw,'SQL roundtrip')
    restored.close()
    return blob

def replace(path,blob):
    tmp=path.with_suffix('.pending')
    tmp.write_bytes(blob)
    tmp.replace(path)

def read_schedule(blob,aes,context):
    if not blob.startswith(MAGIC):
        return json.loads(gzip.decompress(aes.decrypt(blob[:12],blob[12:],context)))
    db=unlock(blob,aes,context)
    try:
        return {name:json.loads(value) for name,value in db.execute(
            'select name,value from sources order by position')}
    finally:
        db.close()

def schedule(rows,aes,context,flows=False):
    import sys
    sys.path.insert(0,str(ROOT/'db110'))
    from migrate import Import,open_db
    db=open_db()
    db.execute('pragma temp_store=memory')
    db.execute('pragma user_version=111')
    loader=Import(db,'1.11')
    if flows:
        loader.flows(rows)
    else:
        loader.calendar(rows)
        loader.calendar({k:v for k,v in rows.get('_extra',{}).items()
                         if v.get('sessions') and not rows.get(k,{}).get('sessions')})
    db.execute('create table sources(position integer primary key,name text unique,value text not null)')
    db.executemany('insert into sources values(?,?,?)',((i,k,json.dumps(v,ensure_ascii=False))
                   for i,(k,v) in enumerate(rows.items())))
    blob=seal(db,aes,context)
    db.close()
    require(read_schedule(blob,aes,context)==rows,'Kalenderexport')
    return blob
