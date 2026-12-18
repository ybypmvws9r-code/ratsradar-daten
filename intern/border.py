"""Public neighbours only. Geometry derived from GeoBasis-DE/BKG VG250 2025, dl-de/by-2-0."""
import os, re, json, time, sys, base64, hashlib, subprocess, datetime, gzip
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from concurrent.futures import ThreadPoolExecutor
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from protected_db import connect,seal,unlock,replace
import privacy
root=Path(__file__).parent
config=json.loads((root/'border.json').read_text())
assert len(config)==len(set(c['id'] for c in config))==28 and sum(len(c['near']) for c in config)==54
today=datetime.date.today()
ctx=b'RatsRadar-neighbours-21'
path=root/'border.enc'
def cipher(salt):
 return AESGCM(hashlib.pbkdf2_hmac('sha256',os.environ['RATSRADAR_PASSWORD'].strip().encode(),salt,1000000,32))
def read():
 if path.exists():
  raw=path.read_bytes()
  return unlock(raw[16:],cipher(raw[:16]),ctx)
 if os.getenv('RR_INIT_NEIGHBOURS')!='1':raise ValueError('Nachbarbestand fehlt')
 db=connect()
 db.executescript('''
 CREATE TABLE towns(id TEXT PRIMARY KEY, name TEXT UNIQUE, area TEXT, portal TEXT, checked TEXT, state TEXT);
 CREATE TABLE edges(outer_id TEXT REFERENCES towns, inner_id TEXT, local_name TEXT, PRIMARY KEY(outer_id,inner_id));
 CREATE TABLE meetings(place TEXT REFERENCES towns, link TEXT PRIMARY KEY, day TEXT, body TEXT, items TEXT, checked TEXT);
 CREATE TABLE documents(url TEXT PRIMARY KEY, hits TEXT, checked TEXT);
 ''')
 return db
def save(db):
 salt=os.urandom(16)
 replace(path,salt+seal(db,cipher(salt),ctx))
def fetch(url,host,pdf=False):
 if urlsplit(url).hostname!=host or not url.startswith('https://'):raise ValueError('host')
 time.sleep(.35)
 data=subprocess.check_output(['curl','-fsS','--proto','=https','--max-time','22','--max-filesize','20000000' if pdf else '4500000','-A','RatsRadar/2.1 (+https://github.com/ybypmvws9r-code/ratsradar-daten)',url],stderr=subprocess.DEVNULL,env={'PATH':os.environ['PATH']})
 if pdf:return data
 from lxml import html
 return html.fromstring(data.decode('utf8' if b'utf-8' in data[:2000].lower() or b'RisSitzung' in data else 'cp1252',errors='replace'))
def clean(el):return ' '.join(el.text_content().split())
def calendar(c,year):
 url=c['url'];host=urlsplit(url).hostname
 if host.endswith('.ris-portal.de'):
  api='https://'+host+'/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_resource=loadSessions'
  if 'verwaltungId' in url:api+='&verwaltungId=14901&_RisSitzung_verwaltungId=14901'
  rows=json.loads(fetch(api+f'&_RisSitzung_year={year}&_RisSitzung_month=6&_RisSitzung_day=1&_RisSitzung_filterGremiumIds=&_RisSitzung_filterTypeOfRisCalendarItems=&_RisSitzung_viewMode=year',host,True))
  for r in rows:
   link=r.get('sessionLink','')
   if 'verwaltungId' in url and 'wiesensteig' not in str(r).lower():continue
   if link and 'sitzungId=' in link:yield link,r['start'][:10],r['label'].split()[0]
 elif host.endswith('.komm.one') or host=='service.ebersbach.de':
  ext='php' if host=='service.ebersbach.de' else 'asp'
  base='https://'+host+('/bi/' if ext=='asp' else '/buergerinfo/')
  h=fetch(base+'gr0040.'+ext,host)
  for a in dict.fromkeys(h.xpath('//a[starts-with(@href,"si0046.")]/@href')):
   if not re.fullmatch(r'si0046\.\w+\?[\w=&]+',a):continue
   try:h=fetch(base+a+f'&__cjahr={year}',host)
   except Exception:continue
   for tr in h.xpath('//tr[.//a[contains(@href,"__ksinr=")]]'):
    d=re.search(r'(\d\d)\.(\d\d)\.'+str(year),clean(tr))
    if not d:continue
    for b in tr.xpath('.//a[starts-with(@href,"si005")]'):
     if re.fullmatch(r'si005[67]\.\w+\?__ksinr=\d+',b.get('href')):
      yield base+b.get('href'),f'{year}-{d[2]}-{d[1]}',clean(b)[:105]
def detail(url,host):
 h=fetch(url,host)
 if host.endswith('.ris-portal.de'):
  for part in h.xpath('//div[@class="top-item"]'):
   spans=part.xpath('.//p/span')
   if len(spans)<2:continue
   docs=list(dict.fromkeys(x.replace(':443/', '/') for x in part.xpath('.//@data-href') if 'singleDocument' in x))
   yield [clean(spans[0]),clean(spans[1]),docs]
 else:
  for row in h.xpath('//tr[td[contains(@class,"tofnum")]]|//div[contains(@class,"card-light")]'):
   nums=row.xpath('./td[contains(@class,"tofnum")]|.//span[@class="badge"]')
   text=row.xpath('./td[contains(@class,"tolink") or contains(@class,"tobetr")]|.//div[contains(@class,"smc-card-text-title")]')
   if nums and text and re.match(r'^Ö\s*\d',clean(nums[0])):
    docs=[urljoin(url,x) for x in row.xpath('.//a/@href') if re.fullmatch(r'getfile\.\w+\?id=\d+&type=do',x)]
    yield [clean(nums[0]),clean(text[0]),list(dict.fromkeys(docs))]
def municipal(c):
 host=urlsplit(c['url']).hostname
 rt=host=='ris.reutlingen.de'
 url=c['url']+('meeting_period_overview_doc.xsp' if rt else '')
 h=fetch(url,host)
 for title in h.xpath('//tr[not(.//tr)]' if rt else '//h3'):
  match=re.search(r'(\d\d)\.(\d\d)\.(20\d\d)',clean(title))
  if not match or int(match[3])<2025:continue
  day='-'.join([match[3],match[2],match[1]])
  items=[];body='Gemeinderat'
  if rt:
   a=title.xpath('.//a')
   if not a:continue
   body=clean(a[0])
  elif host=='www.gruibingen.de':
   for strong in title.xpath('..//strong'):
    topic=re.match(r'TOP\s*(\d+[.\d]*)\s*[:.)-]?\s*(.+)',clean(strong),re.I)
    if topic:items.append([topic[1],topic[2][:360],[]])
  else:
   for row in title.xpath('..//table[1]//tr'):
    cells=row.xpath('./td')
    if len(cells)>=3 and re.match(r'^\d+\.',clean(cells[0])):
     items.append([clean(cells[0]),clean(cells[2])[:360],[]])
  if rt or items:
   yield (c['id'],url+'#'+day+'-'+hashlib.sha256(body.encode()).hexdigest()[:8],day,body,json.dumps(items,ensure_ascii=False),today.isoformat())

def pdfhits(url,host):
 raw=fetch(url,host,True)
 if not raw.startswith(b'%PDF'):raise ValueError('PDF')
 text=subprocess.run(['pdftotext','-','-'],input=raw,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,timeout=22,check=True).stdout.decode(errors='replace')
 if privacy.excluded(text):return {}
 # Restrict the secondary index to public places and subject terms.
 hits={}
 for page,body in enumerate(text.split('\f'),1):
  for token in privacy.tokens(body):
   if token in places or any(token.startswith(x) for x in stems):
    hits.setdefault(token,[]).append(page)
 return hits

places={n.lower().replace('ß','ss').split()[0] for c in config for n in [c['name'],*c['near']]}
stems='abwasser klär wasser energie klima wind solar photovoltaik verkehr radweg radverkehr bus öpnv lärm mobilität schule schul kinder kita betreuung feuerwehr baugebiet bebauung flächennutzung regionalplan wohn haushalt förder grundsteuer hebesatz straßen strassen glasfaser breitband digital verband interkommunal nachbar beteiligung stellungnahme vereinbarung zusammenarbeit brücke hochwasser starkregen natur naturschutz gewerbe finanz beschluss antrag investition sport sanierung wärme'.split()

def index(db,seconds):
 deadline=time.monotonic()+seconds
 previous=dict(db.execute('select url,checked from documents'))
 queues={}
 for link,day,raw in db.execute('select link,day,items from meetings order by day desc'):
  host=urlsplit(link).hostname
  for _,title,docs in json.loads(raw):
   for url in docs:
    if url in previous:continue
    weight=0 if places.intersection(privacy.tokens(title)) else 1
    queues.setdefault(host,{})[url]=(weight,day[:4])
 def scan(q):
  host,queue=q
  # Alternate years so the archive progresses even on slow portals.
  years=[[u for u in queue if queue[u][1]==y] for y in sorted(set(x[1] for x in queue.values()))]
  from itertools import zip_longest
  urls=[u for group in zip_longest(*years) for u in group if u]
  for u in sorted(urls,key=lambda x:queue[x][0]):
   if time.monotonic()>deadline:break
   try:yield u,json.dumps(pdfhits(u,host),ensure_ascii=False),today.isoformat()
   except Exception:continue
  # Poll each host in its own sequential queue. Start the least covered first.
 done={}
 for url in previous:
  host=urlsplit(url).hostname
  done[host]=done.get(host,0)+1
 with ThreadPoolExecutor(8) as pool:
  for rows in pool.map(lambda q:list(scan(q)),sorted(queues.items(),key=lambda x:done.get(x[0],0))):
   db.executemany('insert or replace into documents values(?,?,?)',rows)
 print('PDFs',db.execute('select count(*) from documents').fetchone()[0],flush=True)

def export(db):
 docs={u:json.loads(s) for u,s in db.execute('select url,hits from documents')}
 result=[]
 for c in config:
  key=c['id']
  rows=[]
  for link,date,body,raw,stamp in db.execute('select link,day,body,items,checked from meetings where place=? order by day desc,link',(key,)):
   items=json.loads(raw)
   rows.append([link,date,body,items,stamp])
  checked,status=db.execute('select checked,state from towns where id=?',(key,)).fetchone()
  result.append(dict(**c,rows=rows,checked=checked,status=status))
 evidence=db.execute('select * from evidence order by day desc').fetchall() if db.execute("select 1 from sqlite_master where name='evidence'").fetchone() else []
 return dict(towns=result,evidence=evidence,docs={u:docs[u] for c in result for row in c['rows'] for item in row[3] for u in item[2] if u in docs})

def packed(db):
 return base64.b64encode(gzip.compress(json.dumps(export(db),ensure_ascii=False,separators=(',',':')).encode(),mtime=0)).decode()

def worker(c,old,deadline):
 if c['id'] in ('08117028','08415061','08415062'):
  try:
   data=list(municipal(c))
   return c,data,'Kalender' if data else 'Quellenlink'
  except Exception:return c,[],'Abruf fehlgeschlagen'
 host=urlsplit(c['url']).hostname
 rows={};result=[];errors=0
 for year in range(today.year+1,2024,-1):
  try:
   for link,d,b in calendar(c,year):
    if str(year)==d[:4] and urlsplit(link).hostname==host:rows[link]=(d,b)
  except Exception:errors+=1
 for link,(day,body) in sorted(rows.items(),key=lambda x:x[1],reverse=True):
  if time.monotonic()>deadline:errors+=1;break
  if link in old and day<(today-datetime.timedelta(days=90)).isoformat() and old[link]:continue
  try:
   items=[r for r in detail(link,host) if r[1] and not privacy.excluded(r[1]) and not re.search('nicht[ -]?öffentlich',r[1],re.I)]
   if items or day>=today.isoformat():result.append((c['id'],link,day,body,json.dumps(items,ensure_ascii=False),today.isoformat()))
  except Exception:errors+=1
 print(c['name'],len(rows),len(result),errors,flush=True)
 return c,result,'Teilabruf' if rows and errors else 'Kalender' if rows else 'Quellenlink'
def update(db):
 old={link:items!='[]' for link,items in db.execute('select link,items from meetings')}
 deadline=time.monotonic()+int(os.getenv('RR_BORDER_TIME',260))
 with ThreadPoolExecutor(7) as pool:
  for c,result,state in pool.map(lambda c:worker(c,old,deadline),sorted(config,key=lambda c:sum(c['url'].split('/')[2]==urlsplit(x).hostname for x in old))):
   db.execute('insert or replace into towns values(?,?,?,?,?,?)',(c['id'],c['name'],c['area'],c['url'],today.isoformat(),state))
   db.execute('delete from edges where outer_id=?',(c['id'],))
   db.executemany('insert into edges values(?,?,?)',[(c['id'],v,k) for k,v in c['near'].items()])
   db.executemany("insert into meetings values(?,?,?,?,?,?) on conflict(link) do update set day=excluded.day,body=excluded.body,items=excluded.items,checked=excluded.checked where excluded.items!='[]' or meetings.items='[]'",result)
 save(db)
if __name__=='__main__':
 db=read()
 update(db)
 index(db,int(os.getenv('RR_PDF_TIME',130)))
 save(db)
