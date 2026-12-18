"""Public council metadata only. Never import PDFs or internal records here."""
import datetime
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from urllib.parse import urlsplit

DB = Path(__file__).resolve().parent/'source'/'councils.sqlite'
SCHEMA = """
PRAGMA user_version=110;
CREATE TABLE town (
 slug TEXT PRIMARY KEY, city TEXT NOT NULL UNIQUE,
 checked TEXT, error TEXT
) WITHOUT ROWID;
CREATE TABLE agenda (
 slug TEXT REFERENCES town(slug), position INTEGER NOT NULL,
 kind TEXT NOT NULL, reference TEXT NOT NULL, title TEXT NOT NULL,
 year INTEGER NOT NULL CHECK(year>=2022), url TEXT NOT NULL,
 meeting_date TEXT, PRIMARY KEY(slug,position)
) WITHOUT ROWID;
CREATE INDEX by_reference ON agenda(slug,reference);
CREATE INDEX by_year ON agenda(year,slug);
"""

def validate(city, rows):
    if not rows:
        raise ValueError('Leere Quelle')
    for r in rows:
        if (len(r) not in (8,9) or r[0]!=city or not r[3] or r[4]<2022
                or r[6:8]!=['',''] or urlsplit(r[5]).scheme!='https'
                or not urlsplit(r[5]).hostname
                or (len(r)==9 and r[8] and datetime.date.fromisoformat(r[8]).year!=r[4])):
            raise ValueError('Ungültiger Ratsdatensatz')

def read(db):
    if db.execute('pragma user_version').fetchone()!=(110,):
        raise ValueError('Unbekannte Datenbankversion')
    sources, status = {}, {}
    for slug,city,checked,error in db.execute('SELECT slug,city,checked,error FROM town ORDER BY slug'):
        if not slug or Path(slug).name!=slug:
            raise ValueError('Quellenname')
        rows=[]
        for kind,ref,title,year,url,date in db.execute(
            'SELECT kind,reference,title,year,url,meeting_date FROM agenda WHERE slug=? ORDER BY position',(slug,)):
            rows.append([city,kind,ref,title,year,url,'','']+([] if date is None else [date]))
        validate(city,rows)
        sources[city]=(Path('source')/(slug+'.json'),rows)
        if checked or error:
            status[city]={k:v for k,v in [('checked',checked),('error',error)] if v}
    if len(sources)<33 or db.execute('PRAGMA foreign_key_check').fetchone():
        raise ValueError('Unvollständiger Ratsbestand')
    return sources,status

def snapshot(path=DB):
    with closing(sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)) as db:
        db.execute('PRAGMA trusted_schema=OFF')
        db.execute('BEGIN')
        return read(db)

def save(sources,status,path=DB,*,initial=False):
    if initial and path.exists():
        raise FileExistsError(path)
    uri=path.resolve().as_uri()+('?mode=rwc' if initial else '?mode=rw')
    with closing(sqlite3.connect(uri,uri=True)) as db, db:
        db.execute('PRAGMA foreign_keys=ON')
        if initial:
            db.executescript(SCHEMA)
        db.execute('BEGIN IMMEDIATE')
        previous={} if initial else read(db)[0]
        if not initial and set(previous)!=set(sources):
            raise ValueError('Quellen geändert')
        for city,(file,rows) in sources.items():
            validate(city,rows)
            meta=status.get(city,{})
            db.execute("""INSERT INTO town VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE
                SET checked=excluded.checked,error=excluded.error""",
                (file.stem,city,meta.get('checked'),meta.get('error')))
            if city in previous:
                old=previous[city][1]
                if len(rows)<.95*len(old):
                    raise ValueError('Bestandsrückgang')
                if old==rows:
                    continue
                db.execute('DELETE FROM agenda WHERE slug=?',(file.stem,))
            db.executemany('INSERT INTO agenda VALUES(?,?,?,?,?,?,?,?)',
                ((file.stem,i,*r[1:6],r[8] if len(r)==9 else None) for i,r in enumerate(rows)))
        if read(db)!=(sources,status) or db.execute('PRAGMA integrity_check').fetchall()!=[('ok',)]:
            raise ValueError('SQL-Rückprüfung fehlgeschlagen')

def migrate():
    sources={}
    for file in sorted(DB.parent.glob('*.json')):
        rows=json.loads(file.read_bytes())
        city=rows[0][0]
        if city in sources:
            raise ValueError('Doppelte Quelle')
        sources[city]=(Path('source')/file.name,rows)
    save(sources,json.loads((DB.parent.parent/'status.json').read_bytes()),initial=True)

def archive_export(path=DB):
    # Only for the legacy archive importer in a disposable runner checkout.
    sources,_=snapshot(path)
    for file,rows in sources.values():
        with (path.parent/file.name).open('x') as out:
            json.dump(rows,out,ensure_ascii=False)

if __name__=='__main__':
    import sys
    if sys.argv[1:]==['--archive-export']:
        archive_export()
    elif sys.argv[1:]==['--migrate']:
        migrate()
    else:
        raise SystemExit('Choose --archive-export or --migrate')
