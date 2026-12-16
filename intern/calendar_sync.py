"""Public council meetings. Store only public agenda metadata in the encrypted snapshot."""
import datetime as dt, json, os, re, subprocess, concurrent.futures, urllib.parse as url
from pathlib import Path
from zoneinfo import ZoneInfo
from lxml import html

root=Path(__file__).parent
sources=json.loads((root/'calendars.json').read_text())
today=dt.datetime.now(ZoneInfo('Europe/Berlin')).date().isoformat()
def fetch(link):
    return subprocess.check_output(['curl','-fsSL','--proto','=https','--max-time','20',link]).decode('utf8','replace')
def text(a):
    return ' '.join(' '.join(a.itertext()).split())
def date(s):
    return dt.datetime.strptime(s,'%d.%m.%Y').date().isoformat()
def local(base,link):
    link=url.urljoin(base,link)
    if url.urlparse(link).hostname!=url.urlparse(base).hostname or not link.startswith('https://'): raise ValueError()
    return link
def meeting(d,t,p,l,items=None):
    return dict(day=d,time=t if re.fullmatch(r'\d\d:\d\d',t) else '',place=p,url=l,items=items)
def ris(base):
    found={}
    for a in html.fromstring(fetch(base)).xpath('//a[contains(@href,"sitzungId=")]'):
        s=text(a.getparent().getparent())
        m=re.search(r'(\S+:\S+) Sitzung Gemeinderat am (\d\d\.\d\d\.\d{4}) (.*)',s)
        if m and date(m[2])>=today and not re.search('abgesagt|entfällt',s,re.I):
            d=date(m[2])
            found[d]=meeting(d,m[1],m[3].replace('Schriftstücke vorhanden ','').strip(),local(base,a.get('href')))
    if not found:return
    r=found[min(found)]
    try:
        h=html.fromstring(fetch(r['url']))
        items=[]
        for a in h.xpath('//div[contains(@class,"rp-top-list-wrapper")][starts-with(normalize-space(.),"Öffentlicher Teil")]//div[@class="top-item-link"]/a'):
            m=re.search(r'Detailseite des ([\d.]+) Tagesordnungspunkts (.+) öffnen',text(a))
            if m:
                items.append([m[1],m[2], 'Sitzungsvorlage' in text(a.getparent().getparent()),local(base,a.get('href'))])
        if items or 'Tagesordnungspunkte noch nicht vorhanden' in text(h):r['items']=items
    except Exception:pass
    return r
def ess(base):
    rows=[]
    for event in re.sub(r'\r?\n[ \t]','',fetch(base+'/ics/SD.NET_RIM.ics')).split('BEGIN:VEVENT')[1:]:
        f={k.split(';')[0]:v for k,_,v in (s.partition(':') for s in event.splitlines())}
        if f.get('SUMMARY')!='Gemeinderat' or f.get('STATUS')=='CANCELLED':continue
        d=dt.datetime.strptime(f['DTSTART'],'%Y%m%dT%H%M%S')
        if d.date().isoformat()>=today:
            rows.append(meeting(d.date().isoformat(),d.strftime('%H:%M'),f.get('LOCATION',''),local(base,re.search('https://\\S+',f['DESCRIPTION'])[0])))
    if rows:
        r=min(rows,key=lambda a:a['day'])
        h=html.fromstring(fetch(r['url']))
        if 'keine Tagesordnung' in text(h):r['items']=[]
        else:
            items=[]
            for tr in h.xpath('//tr[td]'):
                cells=[text(a) for a in tr.xpath('./td')]
                if re.match(r'^Ö\s*\d',text(tr)) and len(cells)>1:
                    items.append([cells[0],max(cells,key=len),False,r['url']])
            if items:r['items']=items
        return r
def grem(base):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        import shutil
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
        p=browser.new_page()
        p.goto(url.urljoin(base,'/'))
        p.wait_for_selector('a[href*="/meeting/"]',timeout=15000)
        h=html.fromstring(p.content())
        browser.close()
    return grem_page(base,h)
def grem_page(base,h):
    links=[]
    for a in h.xpath('//a[contains(@href,"/meeting/")]'):
        m=re.search(r'(\d\d\.\d\d\.\d{4})\s*(\d\d:\d\d).*Sitzung des Gemeinderat',text(a))
        if m and date(m[1])>=today and not re.search('abgesagt|entfällt',text(a),re.I):
            links.append((date(m[1]),m[2],local(base,a.get('href'))))
    if links:
        d,t,l=min(links)
        api='/api.php?json=true&platform=web&id=meetings&action=get&meeting_id='+str(int(l.split('/')[-1]))+'&with_agenda_item_documents=true'
        j=json.loads(fetch(url.urljoin(base,api)))
        items=[]
        for x in j.get('agenda_items',[]):
            if x.get('title') and x.get('number') and not re.search(r'^(NÖ|nichtöffentlich)',str(x['number']),re.I):
                items.append([str(x['number']),text(html.fragment_fromstring(x['title'],create_parent=True)),bool(x.get('has_documents')),l])
        return meeting(d,t,(j.get('room') or {}).get('Bezeichnung',''),l,items if items or j.get('agenda_items')==[] else None)
def annual(base):
    h=html.fromstring(fetch(base))
    a=next(a for a in h.xpath('//a') if text(a)=='Sitzungstermine')
    l=local(base,a.get('href'))
    body=text(html.fromstring(fetch(l)))
    months='Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
    dates=[]
    for y,section in re.findall(r'(?:Jahr |Sitzungstermine )(20\d\d)(.*?)(?=Sitzungstermine 20|Termine für das Jahr 20|Seiteninhalt|Ansprechpartner|$)',body):
        for day,month in re.findall(r'(\d{1,2})\.\s*('+'|'.join(months)+')',section):
            d=dt.date(int(y),months.index(month)+1,int(day)).isoformat()
            if d>=today:dates.append(d)
    if dates:return meeting(min(dates),'','Jahresliste · bitte prüfen',l)
def collect(c):
    b=sources[c]
    try:
        if 'ris-portal.de' in b:return ris(b)
        if 'gremien.info' in b:return grem(b)
        if c=='Esslingen am Neckar':return ess(b)
        if c in ('Altenriet','Schlaitdorf'):return annual(b)
    except Exception as e:print('Prüfung offen',c,type(e).__name__)
def merge(old,new):
    if not new:return dict(old,stale=True) if old else {}
    new['checked']=today
    if old and old['url']==new['url'] and old['day']==new['day']:
        if new['items'] is None and old['items']:
            new.update(items=old['items'],stale=True,checked=old['checked'])
        elif new['items'] and old['items'] is not None:
            titles={x[1] for x in old['items']}
            for x in new['items']:
                prev=next((v for v in old['items'] if v[1]==x[1]),[])
                if x[1] not in titles:x.append(today)
                elif len(prev)>4:x.append(prev[4])
        if new['time']!=old['time'] or new['place']!=old['place']:new['changed']=today
        elif old.get('changed'):new['changed']=old['changed']
    return new
def run(old):
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        return {c:merge(old.get(c),r) for c,r in zip(sources,pool.map(collect,sources))}
