"""Public SessionNet links only. Probe results contain no document content."""
import datetime as dt, json, os, re, sys, time, subprocess, gzip, secrets
from pathlib import Path

from lxml import html
import privacy

ROOT=Path(__file__).parent

COUNTY='eslra'
PORTALS=sorted(set(re.findall(r'https://([a-z0-9-]+)-sitzungsdienst\.komm\.one/',(ROOT/'public/ratsradar/index.html').read_text())))
assert COUNTY in PORTALS and len(PORTALS)>=12
def base(host):
    assert host in PORTALS
    return 'https://'+host+'-sitzungsdienst.komm.one/bi/'
def clean(x):return ' '.join(x.text_content().split())
def links(x,pattern):
    out={}
    for a in x.xpath('.//a[@href]'):
        u=a.get('href')
        if re.fullmatch(pattern,u,re.I):out[u]=clean(a) or out.get(u,'')
    return out
SESSION=r'si005[67]\.asp\?__ksinr=\d+'
LIST=r'si0046\.asp\?[a-z0-9_=&]+'
PDF=r'getfile\.asp\?id=\d+&type=do'
VO=r'vo0050\.asp\?__kvonr=\d+'
class Missing(Exception):pass

def transfer_error(r):
    labels={5:'Proxyname',6:'DNS',7:'Verbindungsaufbau',18:'Übertragung unvollständig',
        28:'Zeitlimit',35:'TLS-Verbindung',52:'Leere Antwort',55:'Sendefehler',
        56:'Empfangsfehler',60:'Zertifikat',63:'Dateigröße',77:'Zertifikatsspeicher',
        92:'HTTP/2-Übertragung'}
    # Report categories only, never raw network or document content.
    reason=labels.get(r.returncode,'Abruf fehlgeschlagen')
    msg=r.stderr.lower()
    for token,value in [(b'connection reset','Verbindung zurückgesetzt'),(b'connection refused','Verbindung abgelehnt'),
        (b'network is unreachable','Netz nicht erreichbar'),(b'resolving timed out','DNS-Zeitlimit'),
        (b'ssl connection timeout','TLS-Zeitlimit'),(b'certificate has expired','Zertifikat abgelaufen')]:
        if token in msg:
            reason=value
            break
    return 'curl '+str(r.returncode)+' · '+reason

class Client:
    def __init__(self,host):
        self.host=host
        self.last=0
        self.blocked=False
    def get(self,u,pdf=False):
        if self.blocked:raise Missing('blockiert')
        if not re.fullmatch('|'.join([SESSION,LIST,PDF,r'(?:info|gr0040|si0040)\.asp']),u,re.I):raise Missing('Linkformat')
        time.sleep(max(0,self.last+1-time.monotonic()))
        self.last=time.monotonic()
        large=pdf and self.host==COUNTY
        seconds=150 if large else 25 if pdf else 12
        limit=80*1024**2 if large else 25000000 if pdf else 3000000
        try:
            r=subprocess.run(['curl','-sS','--proto','=https','--connect-timeout','6','--max-time',str(seconds),'--max-filesize',str(limit),'-A','RatsRadar/0.9.5 (+https://gruene-es.de/ratsradar/)','-w','%{http_code}',base(self.host)+u],capture_output=True,timeout=seconds+5)
        except subprocess.TimeoutExpired:raise Missing('Zeitlimit')
        b,code=r.stdout[:-3],r.stdout[-3:].decode(errors='ignore')
        if code in ('403','429') or b'Anfrage blockiert' in b[:2500] or b'CAPTCHA' in b[:1000]:
            self.blocked=True
            raise Missing('HTTP '+code if code in ('403','429') else 'Sperrseite '+code)
        if r.returncode:raise Missing(transfer_error(r))
        if not code.isdigit() or code=='000':raise Missing('Keine HTTP-Antwort')
        if code!='200':raise Missing('HTTP '+code)
        if pdf:
            if not b.startswith(b'%PDF-'):raise Missing('kein PDF')
            return b
        if b'SessionNet' not in b:raise Missing('unbekanntes Format')
        return html.fromstring(b.decode('utf-8','replace'))
def groups(page):
    out={}
    for row in page.xpath('//tr'):
        names=row.xpath('.//td[contains(@class,"grname")]')
        for u in links(row,LIST):
            if names:out[u]=clean(names[0])
    return out
def cards(page):
    for row in page.xpath('//tr[td[contains(@class,"tofnum")]]'):
        badge=row.xpath('./td[contains(@class,"tofnum")]')
        title=row.xpath('./td[contains(@class,"tolink") or contains(@class,"tobetr")]')
        if title and re.match(r'^Ö\s*\d',clean(badge[0])):
            yield dict(top=clean(badge[0]),title=clean(title[0]),vo=links(row,VO),docs=links(row,PDF))
    for x in page.xpath('//div[contains(@class,"card-light")]'):
        badge=x.xpath('.//span[@class="badge"]')
        title=x.xpath('.//div[contains(@class,"smc-card-text-title")]')
        if badge and title and re.match(r'^Ö\s*\d',clean(badge[0])):
            yield dict(top=clean(badge[0]),title=clean(title[0]),vo=links(x,VO),docs=links(x,PDF))
def probe(host):
    c=Client(host);result=['–']*5
    sessions={};documents={}
    for i,u in enumerate(['info.asp','gr0040.asp','si0040.asp']):
        try:
            p=c.get(u);sessions.update(links(p,SESSION))
            result[i]='ok'
            if i==1:
                ls=links(p,LIST);result[i]=str(len(ls))+' Listen'
                if ls:
                    try:
                        listing=c.get(next(iter(ls)));sessions.update(links(listing,SESSION))
                        result[i]+=' · '+str(len(links(listing,SESSION)))+' Termine in Liste 1'
                    except Missing as e:result[i]+=' · '+str(e)
        except Missing as e:
            result[i]=str(e)
            if result[i].startswith(('curl 5 ·','curl 6 ·','curl 7 ·','curl 35 ·','curl 60 ·','curl 77 ·')):return result
        if c.blocked:return result
    if host=='ostfildern':sessions={'si0057.asp?__ksinr=1610':'',**sessions}
    if host==COUNTY:sessions={'si0056.asp?__ksinr=402':'',**sessions}
    for u in list(sessions)[:2]:
        try:
            p=c.get(u);items=list(cards(p))
            result[3]=str(len(items))+' öff. TOP' if items else 'Seite ohne erkannte TOP'
            for item in items:documents.update(item['docs'])
            documents.update(public(p))
            if documents:
                result[3]='['+result[3]+']('+base(host)+u+')'
                break
        except Missing as e:result[3]=str(e)
        if c.blocked:break
    if documents:
        try:c.get(next(iter(documents)),True);result[4]='PDF bestätigt'
        except Missing as e:result[4]=str(e)
    return result
def public(node):
    return {u:t for u,t in links(node,PDF).items() if re.search(r"\böffentlich|Bekanntmachung|Aushang|Einladung",t,re.I) and not re.search(r'nicht[ -]?öffentlich',t,re.I)}
def test():
    lines=['## Komm.ONE · Diagnose 0.9.5a', 'curl-Codes bezeichnen Übertragungsfehler. HTTP-Codes stammen vom Webserver.','', '|Portal|Start|Gremien|Kalender|Sitzung|Dokument|','|---|---|---|---|---|---|']
    for host in PORTALS:
        try:r=probe(host)
        except Exception as e:r=[type(e).__name__]+['–']*4
        lines.append('|['+('Landkreis Esslingen' if host==COUNTY else host)+']('+base(host)+'info.asp)|'+'|'.join(r)+'|')
        print(lines[-1],flush=True)
    lines+=['','– = kein Test möglich. Bei Sperre endet der Test des Portals. Ein grüner Lauf bestätigt die Durchführung, nicht die Erreichbarkeit aller Quellen.']
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:f.write('\n'.join(lines)+'\n')

def scan(client,previous,today,municipal=False):
    YEAR=int(today[:4])
    old={x['id']:x for x in previous.get('sessions',[])}
    try:lists=groups(client.get('gr0040.asp'))
    except Missing as error:
        print('Gremienverzeichnis:', error)
        lists={}
    detail_failed=0
    tables={**previous.get('lists',{}),**lists}
    found={};failed=[]
    for url,name in tables.items():
        if municipal and not re.search("gemeinderat|ausschuss",name,re.I):continue
        try:
            page=client.get(url)
            if str(YEAR) not in page.xpath('string(//title)'):raise Missing('anderes Jahr')
            if not links(page,SESSION) and 'Keine Daten' not in clean(page):raise Missing('Listenformat')
        except Missing as error:
            if not failed:print('Erste fehlende Liste:',error)
            failed.append(name);continue
        for row in page.xpath('//tr'):
            d=re.search(r'(\d\d)\.(\d\d)\.'+str(YEAR),clean(row))
            if not d:continue
            for u,caption in links(row,SESSION).items():
                if municipal:
                    if re.search('nicht[ -]?öffentlich|abgesagt|entfällt',caption,re.I):continue
                    if not -90<=(dt.date(YEAR,int(d[2]),int(d[1]))-dt.date.fromisoformat(today)).days<=100:continue
                item=found.setdefault(u,dict(id=u,date=str(YEAR)+'-'+d[2]+'-'+d[1],groups=[],title=caption,docs={},items=[],stamp=''))
                if name not in item['groups']:item['groups'].append(name)
                if caption.startswith('Gemeinsame Sitzung'):
                    for other in tables.values():
                        if other in caption and other not in item['groups']:item['groups'].append(other)
                item['docs'].update(public(row))
    for u,x in old.items():
        if u not in found and (x['date'][:4]<today[:4] or any(g in failed for g in x['groups'])):found[u]=x
    for u,x in sorted(found.items(),key=lambda z:z[1]['date'],reverse=True):
        if x is old.get(u):continue
        try:
            page=client.get(u)
            if not page.xpath('//*[contains(@class,"siname")]'):raise Missing('Format')
            x.update(items=list(cards(page)),stamp=today)
            x['docs'].update(public(page))
        except Missing as error:
            if not detail_failed:print('Erste fehlende Sitzung:',error)
            detail_failed+=1
            if u in old:
                x['items']=old[u]['items'];x['stamp']=old[u]['stamp']
                x['docs']={**old[u]['docs'],**x['docs']}
        for top in x['items']:
            for f in top['docs']:x['docs'].pop(f,None)
    return dict(lists=tables,failed=failed,detailFailed=detail_failed,directoryFailed=not lists,sessions=sorted(found.values(),key=lambda r:r['date'],reverse=True),date=today)

def extract(b):
    try:
        r=subprocess.run(['pdftotext','-enc','UTF-8','-','-'],input=b,capture_output=True,timeout=35)
    except subprocess.TimeoutExpired:raise Missing('PDF-Zeitlimit')
    text=r.stdout.decode(errors='replace')
    if r.returncode:raise Missing('PDF-Lesefehler')
    if privacy.excluded(text):return []
    pages=[sorted(privacy.tokens(p)) for p in text.split('\f')]
    return pages if any(pages) else []

def documents(data):
    return dict.fromkeys(u for x in data['sessions'] for item in [x,*x['items']] for u in item['docs'])
def refresh_county(client,prev,now):
    from county_index import issues
    today=now.isoformat()
    if prev['date']==today and not issues(prev) and prev.get('pages'):
        return prev
    data=scan(client,prev,today)
    pages={};dates={};stale=0;failed=0
    for i,u in enumerate(documents(data)):
        before=prev.get('dates',{}).get(u)
        old=prev.get('pages',{}).get(u)
        if before and old and 0 <= (now-dt.date.fromisoformat(before)).days < 14:
            pages[u]=old;dates[u]=before
            continue
        try:
            p=extract(client.get(u,True))
        except Missing as error:
            if not failed:print('Erster fehlender PDF-Abruf:',error)
            failed+=1
            # Never revive entries rejected by the privacy filter or removed by the source.
            if old and before and str(error) not in ('HTTP 404','HTTP 410'):
                pages[u]=old;dates[u]=before;stale+=1
            continue
        if p:pages[u]=p;dates[u]=today
    data.update(pages=pages,dates=dates,pdfFailed=failed,stale=stale)
    return data

def verified_snapshot(password):
    """Refresh only public county records from an independent network."""
    from county_index import SOURCE, decode, save
    from zoneinfo import ZoneInfo
    now=dt.datetime.now(ZoneInfo('Europe/Berlin')).date()
    prev=decode(SOURCE.read_bytes(),password)
    data=refresh_county(Client(COUNTY),prev,now)
    if data==prev:
        return
    if len(data['sessions'])<len(prev['sessions'])*0.95 or len(data['pages'])<len(prev['pages'])*0.95:
        raise ValueError('Kreisbestand um mehr als 5 Prozent gesunken')
    save(data,password)
    print('Kreis geprüft',data['date'],len(data['sessions']),'Termine',len(data['pages']),'PDFs')

def build():
    import base64
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    tmp=Path(os.environ['RUNNER_TEMP'])
    cipher=AESGCM(base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip()))
    cache=tmp/'kreis95.enc'
    prev=json.loads((ROOT/'kreis2026.json').read_text())
    if cache.exists():
        try:
            blob=cache.read_bytes()
            prev=json.loads(gzip.decompress(cipher.decrypt(blob[:12],blob[12:],b'kreis95')))
        except Exception:print('::warning::Kreiscache nicht lesbar, verwende Grundbestand.')
    from zoneinfo import ZoneInfo
    now=dt.datetime.now(ZoneInfo('Europe/Berlin')).date()
    confirmed=json.loads((ROOT/'kreis2026.json').read_text())
    if not confirmed['failed'] and confirmed['date']>prev['date']:
        prev={**prev,**confirmed}
    client=Client(COUNTY)
    from county_index import prefer_snapshot, issues
    prev=prefer_snapshot(prev,os.environ.pop('RATSRADAR_PASSWORD').strip().encode())
    data=refresh_county(client,prev,now)
    docs=documents(data)
    pages=data['pages']
    raw=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
    (tmp/'kreis.json').write_bytes(raw)
    nonce=secrets.token_bytes(12)
    cache.write_bytes(nonce+cipher.encrypt(nonce,gzip.compress(raw),b'kreis95'))
    n=sum(bool(x['stamp']) for x in data['sessions'])
    print('Kreis: Gremien',len(data['lists']),'Listenfehler',len(data['failed']),'Termine',len(data['sessions']),'Detailseiten inkl. Bestand',n,'PDF-Suche',len(pages),'von',len(docs))
    if issues(data):print('::warning::Kreis · '+' · '.join(issues(data)))
if __name__=='__main__':
    if sys.argv[1]=='probe':test()
    elif sys.argv[1]=='snapshot':
        verified_snapshot(Path(sys.argv[2]).read_bytes().strip())
    else:build()
