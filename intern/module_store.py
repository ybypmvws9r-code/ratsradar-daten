"""Public plan and council aggregates, one record per municipality and module."""
import json
import sqlite3
from contextlib import closing
from pathlib import Path

DB=Path(__file__).resolve().parents[1]/'repo/source/councils.sqlite'
MODULES=('budget','budget_history','mandate','annual')

def read(db,module):
    if module not in MODULES:
        raise ValueError('Modul')
    records={city:json.loads(content) for city,content in db.execute(
        'SELECT city,content FROM municipal_data WHERE module=? ORDER BY position',(module,))}
    if not records or (module=='mandate' and len(records)!=44):
        raise ValueError('Unvollständige Moduldaten')
    return list(records.values()) if module=='budget' else records

def load(module,path=DB):
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('PRAGMA trusted_schema=OFF')
        return read(db,module)

def write(changes,path=DB,initial=False):
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=rw',uri=True)) as db,db:
        db.execute('BEGIN IMMEDIATE')
        if initial:
            db.execute("""CREATE TABLE municipal_data(
                module TEXT NOT NULL,city TEXT NOT NULL,position INTEGER NOT NULL,
                content TEXT NOT NULL CHECK(json_valid(content)),
                PRIMARY KEY(module,city), UNIQUE(module,position)) WITHOUT ROWID""")
        for module,data in changes.items():
            items=[(x['name'],x) for x in data] if module=='budget' else list(data.items())
            if not initial:
                old=read(db,module)
                if old==data:
                    continue
                if module!='budget_history':
                    previous={x['name'] for x in old} if module=='budget' else set(old)
                    if not previous.issubset(dict(items)):
                        raise ValueError('Kommunen fehlen')
                db.execute('DELETE FROM municipal_data WHERE module=?',(module,))
            db.executemany('INSERT INTO municipal_data VALUES(?,?,?,?)',
                ((module,city,i,json.dumps(record,ensure_ascii=False,allow_nan=False,separators=(',',':')))
                 for i,(city,record) in enumerate(items)))
            if read(db,module)!=data:
                raise ValueError('Abweichung beim Rücklesen')
        if db.execute('PRAGMA integrity_check').fetchall()!=[('ok',)]:
            raise ValueError('SQLite-Integrität')

if __name__=='__main__':
    write({m:json.loads(Path(__file__).with_name(m+'.json').read_bytes()) for m in MODULES},initial=True)
