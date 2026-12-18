"""SQLite import and verified export for the static RatsRadar build."""
import subprocess
import collections, datetime, gzip, hashlib, json, re, sqlite3
from pathlib import Path
from urllib.parse import urlsplit, parse_qs

HERE=Path(__file__).resolve().parent
AGS=json.loads((HERE/'ags.json').read_text())
def encode(x):
    return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)
def digest(b):
    return hashlib.sha256(b).hexdigest()
def require(ok,why):
    if not ok:
        raise ValueError(why)
def host(url):
    return urlsplit(url).hostname or ''
def native(url):
    u=urlsplit(url)
    q=parse_qs(u.query)
    for name in ('_RisSitzung_schriftgutId','sitzungId','meeting_id','__ksinr','documentId','__kvorlnr'):
        if q.get(name):
            return [name,q[name][0]]
    m=re.fullmatch(r'/meeting/(\d+)/?',u.path) or re.search(r'/entry/view/(\d+/[\d-]+)',u.fragment)
    return ['meeting',m[1]] if m else ['url',url]

def open_db(raw=None):
    con=sqlite3.connect(':memory:')
    if raw:
        con.deserialize(raw)
        require(con.execute('pragma user_version').fetchone()==(110,), 'Unbekannte DB-Version')
        con.execute('PRAGMA foreign_keys=ON')
        return con
    con.executescript((HERE/'schema.sql').read_text())
    return con

class Import:
    def __init__(self,c,label):
        self.c=c
        self.run=c.execute('INSERT INTO runs(imported,label) VALUES (?,?)',
            (datetime.datetime.now(datetime.timezone.utc).isoformat(),label)).lastrowid
        self.seen={}
        self.old=dict(c.execute('SELECT entity,sha FROM revisions r WHERE since=(SELECT max(since) FROM revisions WHERE entity=r.entity)'))
        self.count=collections.Counter()
        self.changed=0
        self.lookup=collections.defaultdict(list)
        self.tops=collections.defaultdict(list)
        require(len(AGS)==len(set(AGS.values()))==44,'AGS')
        for name,ags in AGS.items():
            c.execute('INSERT OR IGNORE INTO municipalities VALUES(?,?)',(ags,name))
        require(dict(c.execute('SELECT name,ags FROM municipalities'))==AGS,'Geänderte AGS-Zuordnung')

    def warn(self,reason,where):
        self.c.execute('INSERT INTO findings VALUES(?,?,?)',(self.run,reason,where))
    def link(self,x,rel,y):
        self.c.execute('INSERT OR IGNORE INTO links VALUES(?,?,?,?)',(self.run,x,rel,y))
    def put(self,kind,city,source,key,data,quality='source'):
        ags=AGS[city] if city else None
        origin=encode([ags,source])
        ext=encode(key)
        uid=digest(encode([kind,origin,ext]).encode())
        payload=encode(data)
        h=digest(payload.encode())
        if uid in self.seen:
            require(self.seen[uid]==h,'Widersprüchliche ID '+kind+' '+str(city)+' '+uid[:12])
            if kind=='agenda': self.warn('identisch',uid)
            return uid
        self.seen[uid]=h
        self.count[kind]+=1
        self.c.execute('''INSERT INTO entities VALUES(?,?,?,?,?,?,?,?)
            ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen''',
            (uid,kind,ags,origin,ext,quality,self.run,self.run))
        if self.old.get(uid)!=h:
            self.c.execute('INSERT INTO revisions VALUES(?,?,?,?)',(uid,self.run,h,payload))
            self.changed+=1
        return uid

    def rows(self,rows,prefix=''):
        def match(v):
            city,typ,ref,title,year,url=v[:6]
            if city=='Esslingen am Neckar' and re.fullmatch(r'[A-Za-z]+/\d+/20\d\d',ref):
                return [ref]
            return [native(url),ref]
        counts=collections.Counter(encode([v[0],host(v[5]),match(v)]) for v in rows)
        for v in rows:
            city,typ,ref,title,year,url=v[:6]
            date=v[8] if len(v)>8 else None
            key=match(v)
            quality='reference' if len(key)==1 else 'composite'
            if counts[encode([city,host(url),key])]>1:
                key=key+[date,title,typ]
                quality='ambiguous'
            x=self.put('agenda',city,prefix+host(url),key,dict(ref=ref,title=title,year=year,
                       date=date,url=url,type=typ,fields=v[6:]),quality)
            if quality=='ambiguous':
                self.warn('mehrdeutige Referenz',x)
            self.lookup[encode(v[:6])].append(x)
            m=re.match(r'TOP (.*?) · ',ref)
            if m:
                self.tops[city,url,date,m[1].strip(),title].append(x)
            if date and ('/meeting/' in url or 'sitzungId=' in url):
                self.link(x,'meeting',self.put('meeting',city,host(url),native(url),{'url':url,'date':date}))

    def calendar(self,cal):
        for source,entry in cal.items():
            if source=='_extra':
                continue
            city=source if source in AGS else None
            require(city or source=='Region Stuttgart','Unbekannte Kalenderquelle')
            for s in entry.get('sessions',[]):
                url=s['url']
                key=[native(url),s['day']] if native(url)[0]=='url' else native(url)
                session=self.put('calendar',city,host(url),key,{k:v for k,v in s.items() if k!='items'})
                if city and ('/meeting/' in url or 'sitzungId=' in url):
                    self.link(session,'meeting',self.put('meeting',city,host(url),native(url),{'url':url,'date':s['day']}))
                for item in s.get('items') or []:
                    nr,title=item[:2]
                    top=self.put('topic',city,host(url),[key,nr,title],item,'composite')
                    self.link(top,'calendar',session)
                    found=self.tops[city,url,s['day'],str(nr),title]
                    if len(found)==1:
                        self.link(top,'agenda',found[0])
                    for typ in ('facts','resolutions'):
                        fact=(s.get(typ) or {}).get(str(nr))
                        if fact:
                            self.link(self.put(typ,city,host(url),top,fact),'topic',top)
    def flows(self,flows):
        names={'nuertingen':'Nürtingen','filderstadt':'Filderstadt','plochingen':'Plochingen'}
        for ref,(day,items) in flows.items():
            town,mid=ref.rsplit('-',1)
            city=names[town]
            domain=town+'.gremien.info'
            url='https://'+domain+'/meeting/'+mid
            for top,v in items.items():
                nr,title=top.split('|',1)
                case=self.put('case',city,domain,v[0],{'submission':v[0]})
                step=self.put('step',city,domain,[mid,top],dict(date=day,url=url,title=title,detail=v),'composite')
                self.link(step,'case',case)
                found=self.tops[city,url,day,nr,title]
                if len(found)==1:
                    self.link(step,'agenda',found[0])
                else:
                    self.warn('Beratungsstation ohne eindeutigen TOP',step)

    def pdf(self,year,records):
        refs,docs=records
        index=[]
        by_ref=collections.defaultdict(list)
        for i,r in enumerate(refs):
            by_ref[encode(r[:6])].append(i)
        attached=collections.defaultdict(set)
        for i,docrow in enumerate(docs):
            for ix in docrow[0]:
                attached[ix].add(i)
        checked=set()
        for r in refs:
            city=r[0]
            key=encode(r[:6])
            x=self.put('pdf_reference',city,'catalog',r[:6],r,'composite')
            index.append(x)
            if key in checked:
                continue
            checked.add(key)
            targets=set(self.lookup[key])
            if len(targets)==1:
                self.link(x,'agenda',next(iter(targets)))
            elif (len(targets)==len(by_ref[key]) and targets and
                  len({frozenset(attached[i]) for i in by_ref[key]})==1 and
                  r[5].lower().endswith('.pdf')):
                for target in targets:
                    self.link(x,'shared_pdf',target)
                self.warn('Identische Unterlage an mehreren Terminen',x)
            else:
                self.warn('PDF-Referenz ohne eindeutigen Rohdatensatz',x)
        for indices,label,url,pages,*rest in docs:
            require(indices and pages>0,'Fehlende PDF-Zuordnung')
            require(all(type(i)==int and 0<=i<len(index) for i in indices),'Ungültiger PDF-Verweis')
            towns={refs[i][0] for i in indices}
            city=next(iter(towns)) if len(towns)==1 else None
            doc=self.put('document',city,host(url),[year,url],dict(year=year,url=url,pages=pages,
                         label=label,external=native(url)),'catalog-url')
            for i in indices:
                self.link(doc,'reference',index[i])

    def budgets(self,plans,archive):
        def plan(city,year,d,variant,page=1):
            if not d or not d.get('values'):
                return
            url=d['url']
            pid=self.put('plan',city,'budget',[year,url,variant],
                {k:v for k,v in d.items() if k not in ('values','alternate')})
            for code,values in d['values'].items():
                require(type(values[0])==int and type(values[page])==int and values[page]>0,'Betrag/Seite')
                x=self.put('amount',city,'budget',[pid,code],
                    dict(year=year,url=url,code=code,euros=values[0],page=values[page],raw=values,variant=variant))
                self.link(x,'plan',pid)
            if d.get('alternate'):
                plan(city,year,d['alternate'],variant+'-alt')
        for d in plans:
            city=d['name']
            plan(city,2026,{k:d[k] for k in ('url','values','total','status','page')},'base',2)
            plan(city,2025,dict(url=d['url'],values=d.get('both')),'previous',2)
            plan(city,2025,d.get('original25'),'original')
            for year in (2022,2023,2024):
                plan(city,year,d.get('year'+str(year)[2:]),'base')
        for city,recs in archive.items():
            for d in recs:
                plan(city,d['year'],d,'history')

    def load(self,files):
        def get(name):
            return json.loads(files[name])
        for name,raw in files.items():
            sha=digest(raw)
            self.c.execute('INSERT OR IGNORE INTO blobs VALUES(?,?)',(sha,gzip.compress(raw,3,mtime=0)))
            self.c.execute('INSERT INTO files VALUES(?,?,?)',(self.run,name,sha))
        rows=[v for name in sorted(files) if name.startswith('repo/source/') for v in get(name)]
        require(rows,'Leerer Import')
        self.rows(rows)
        cal=get('intern/calendar.local.json')
        self.calendar(cal)
        extra=cal.get('_extra',{})
        self.calendar({k:v for k,v in extra.items() if v.get('sessions')
                       and not cal.get(k,{}).get('sessions')})
        # Use the same municipality, URL, title and date matching as the shipped UI.
        js=(HERE.parent/'coverage.js').read_text()+"""
const [rows,cal]=JSON.parse(require('fs').readFileSync(0,'utf8'))
process.stdout.write(JSON.stringify(rrCombine(rows,{years:[]},cal)))"""
        added=json.loads(subprocess.check_output(['node','-e',js],
            input=encode([rows,cal]).encode(),timeout=60))
        self.rows([v for v in added if v[0] in AGS],'extra:')
        self.flows(get('intern/flows.local.json'))
        self.budgets(get('intern/budget.json'),get('intern/budget_history.json'))
        for city,row in get('intern/mandate.json').items():
            self.put('council',city,'mandate','current',row)
            for k,kind in [('g','committee'),('f','faction')]:
                for label,n in (row.get(k) or {}).items():
                    self.put(kind,city,'mandate',label,dict(name=label,count=n),'name')
        for s in get('intern/kreis2026.json')['sessions']:
            self.put('county_session',None,'kreis',s['id'],s)
        for s in get('pdf/pilot.json')['sources']:
            for row in s['rows']:
                self.put('motion_hint',s['city'],'pilot',[s['url'],row],dict(url=s['url'],row=row),'candidate')
        for name in sorted(files):
            if name.startswith('pdf/records-'):
                self.pdf(int(name[-9:-5]),get(name))
        self.c.execute("""INSERT INTO findings SELECT ?, 'nicht im aktuellen Bestand', id
                          FROM entities WHERE last_seen=?""",(self.run,self.run-1))
        require(self.count['council']==44,'Unvollständige Ratsdaten')
        require(not self.c.execute('PRAGMA foreign_key_check').fetchall(),'Fremdschlüssel')
        require(self.c.execute('PRAGMA integrity_check').fetchone()==('ok',),'Integrität')
        require(export(self.c,self.run)==files,'Export weicht ab')
        return dict(run=self.run,changed=self.changed,counts=self.count,
            checks=dict(self.c.execute('SELECT reason,count(*) FROM findings WHERE run=? GROUP BY reason',(self.run,))))

def export(c,run):
    result={}
    for name,sha,b in c.execute('SELECT name,sha,data FROM files JOIN blobs USING(sha) WHERE run=?',(run,)):
        raw=gzip.decompress(b)
        require(digest(raw)==sha,'Prüfsumme')
        result[name]=raw
    require(result,'Unbekannter Lauf')
    return result
