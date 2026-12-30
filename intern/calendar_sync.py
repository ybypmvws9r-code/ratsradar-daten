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
def accepted(name):
    return re.search('gemeinderat|ausschuss|ausschüss|ortschaftsrat|jugendrat|bezirksbeirat|stadtrat',name,re.I) and not re.search(r'nicht[ -]?öffentlich|abgesagt|entfällt|klausur|fraktionssitzung',name,re.I)
def window(d):
    return -90 <= (dt.date.fromisoformat(d)-dt.date.fromisoformat(today)).days <= 100
def public_protocol(base,h):
    for a in h.xpath('//a[@href]'):
        if re.search(r'(beschlussprotokoll|niederschrift|protokoll)\s+öffentlich\b',text(a),re.I) and not re.search('nicht|gesamt',text(a),re.I):
            return local(base,a.get('href'))
def timespan(r,start,end):
    def clock(value):
        m=re.fullmatch(r'([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?',value or '')
        return m[1].zfill(2)+':'+m[2] if m else ''
    begin=clock(start)
    if not begin:return r
    r['time']=begin
    r.pop('endTime',None)
    stop=clock(end)
    if stop>begin:r['endTime']=stop
    return r

def ris(base):
    for a in html.fromstring(fetch(base)).xpath('//a[contains(@href,"sitzungId=")]'):
        m=re.search(r'(\d{1,2}:\d{2})(?:\s*[-–—]\s*(\d{1,2}:\d{2}))? Sitzung (.+?) am (\d\d\.\d\d\.\d{4})\s*(.*)',text(a.getparent().getparent()))
        if m and accepted(m[3]) and window(date(m[4])) and not re.search('abgesagt|entfällt',text(a),re.I):
            yield timespan(dict(meeting(date(m[4]),m[1],m[5].replace('Schriftstücke vorhanden','').strip(),local(base,a.get('href'))),body=m[3]),m[1],m[2])
def ris_result(r,h,a,nr):
    # Only use the vote panel referenced by this exact public agenda item.
    blocks=a.xpath('ancestor::div[@class="top-item"][1]')
    if len(blocks)!=1:return
    block=blocks[0]
    docs=block.xpath('.//*[@data-type="Sitzungsbeschluss"]/@data-href')
    if len(docs)==1 and 'singleDocument' in docs[0]:
        try:r.setdefault('resolutions',{})[nr]=local(r['url'],docs[0])
        except ValueError:pass
    targets=block.xpath('.//*[starts-with(@aria-controls,"offcanvas-abstimmung")]/@aria-controls')
    if len(targets)!=1 or not re.fullmatch(r'offcanvas-abstimmung\d+',targets[0]):return
    panels=h.xpath('//*[@id=$id]',id=targets[0])
    if len(panels)!=1:return
    raw=text(panels[0])
    if not re.search(r'Tagesordnungspunkt '+re.escape(nr)+r'\s',raw):return
    hits=re.findall(r'Anzahl abgegebener Stimmen: (\d+) (?:Abstimmungstext: (.{1,120}?) )?Ergebnis: Ja (\d+) Nein (\d+) Enthalten (\d+)',raw)
    if len(hits)!=1:return
    total,status,yes,no,abstain=hits[0]
    if not int(total) or int(total)!=int(yes)+int(no)+int(abstain):return
    label={'Dem Beschluss wurde zugestimmt.':'Zugestimmt',
           'Dem Beschluss wurde einstimmig zugestimmt.':'Einstimmig zugestimmt',
           'Der Beschluss wurde abgelehnt.':'Abgelehnt'}.get(status,'Abstimmung')
    vote=f'{label} · Ja {yes} · Nein {no} · Enthaltungen {abstain}'
    r.setdefault('facts',{})[nr]={'vote':vote}

def ris_detail(r,h):
    span=re.search(r'Öffentlicher Teil:\s*(?:ab\s*)?(\d{1,2}:\d\d)(?:\s*[-–—]\s*(\d{1,2}:\d\d))?',text(h),re.I)
    if span:timespan(r,span[1],span[2])
    items=[]
    public=[w for w in h.xpath('//div[contains(@class,"rp-top-list-wrapper")]')
            if w.xpath('./h3') and text(w.xpath('./h3')[0]).lower().rstrip(':') in
            ('öffentlicher teil','öffentliche beratungen','öffentlich','tagesordnung öffentlich')]
    for a in (a for w in public for a in w.xpath('.//div[@class="top-item-link"]/a')):
        m=re.search(r'Detailseite des ([\d.]+) Tagesordnungspunkts (.+) öffnen',text(a))
        if m:
            ris_result(r,h,a,m[1])
            items.append([m[1],m[2],'Sitzungsvorlage' in text(a.getparent().getparent()),local(r['url'],a.get('href'))])
    if items or 'Tagesordnungspunkte noch nicht vorhanden' in text(h):r['items']=items
    r['protocol']=public_protocol(r['url'],h)
def ess(base):
    for event in re.sub(r'\r?\n[ \t]','',fetch(base+'/ics/SD.NET_RIM.ics')).split('BEGIN:VEVENT')[1:]:
        f={k.split(';')[0]:v for k,_,v in (s.partition(':') for s in event.splitlines())}
        if not accepted(f.get('SUMMARY','')) or f.get('STATUS')=='CANCELLED':continue
        d=dt.datetime.strptime(f['DTSTART'],'%Y%m%dT%H%M%S')
        if window(d.date().isoformat()) and 'https://' in f.get('DESCRIPTION',''):
            r=dict(meeting(d.date().isoformat(),d.strftime('%H:%M'),f.get('LOCATION',''),local(base,re.search('https://\\S+',f['DESCRIPTION'])[0])),body=f['SUMMARY'])
            stop=f.get('DTEND','')
            if stop.startswith(f['DTSTART'][:9]) and re.fullmatch(r'\d{8}T\d{6}',stop):
                timespan(r,r['time'],stop[9:11]+':'+stop[11:13])
            yield r
def ess_detail(r,h,public_docs=None):
    public=False
    items=[]
    for tr in h.xpath('//tr[td[@class="column-topnrtext"]]'):
        n,t,ref,docs=tr.xpath('./td')[:4]
        if not re.match(r'^\d',text(n)):
            public=text(t).lower() in ('öffentliche sitzung','öffentlicher teil')
        elif (public or re.search(r'\(öffentlich\)',text(docs),re.I) and not re.search('nicht.?öffentlich',text(tr),re.I)) and text(t):
            if public_docs is not None and not re.search('nicht.?öffentlich',text(tr),re.I):
                for a in docs.xpath('.//a[contains(@href,"/sdnetrim/")]'):
                    label=' '.join((text(a),a.get('title',''))).strip()
                    if re.search('nicht.?öffentlich|vertraulich',label,re.I):continue
                    try:link=local(r['url'],a.get('href'))
                    except ValueError:continue
                    public_docs[link]=text(t)+' · '+(label or 'Unterlage')
            items.append([text(n),text(t),bool(docs.xpath('.//a[contains(@href,"/sdnetrim/")]')),r['url'],None,text(ref)])
    r['protocol']=public_protocol(r['url'],h)
    if items or 'keine Tagesordnung' in text(h):r['items']=items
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
    for a in h.xpath('//a[contains(@href,"/meeting/")]'):
        m=re.search(r'(\d\d\.\d\d\.\d{4})\s*(\d\d:\d\d)\s*(.*)',text(a))
        if m and window(date(m[1])) and accepted(m[3]):
            name=re.sub(r'^(?:\d+\.\s*)?Sitzung (?:des )?','',m[3]).replace('Gemeinderates','Gemeinderat').replace('Ortschaftsrates','Ortschaftsrat').replace('ausschusses','ausschuss')
            yield dict(meeting(date(m[1]),m[2],'',local(base,a.get('href'))),body=name)
def grem_detail(r):
    l=r['url']
    api='/api.php?json=true&platform=web&id=meetings&action=get&meeting_id='+str(int(l.split('/')[-1]))+'&with_agenda_item_documents=true'
    j=json.loads(fetch(url.urljoin(l,api)))
    if j.get('datum')!=r['day'] or not accepted(j.get('titel','')):raise ValueError()
    timespan(r,j.get('beginn_oef') or r['time'],j.get('ende_oef') or j.get('beginn_noef') or j.get('ende'))
    r['place']=(j.get('room') or {}).get('Bezeichnung','')
    from flow_store import compact
    info=compact(j)[1]
    items=[]
    for x in j.get('agenda_items') or []:
        if x.get('status')==1 and x.get('title') and re.match(r'^\d',str(x.get('number',''))) and not re.search('nicht.?öffentlicher teil',x['title'],re.I):
            k=str(x['number'])+'|'+re.sub(r'\s+',' ',x['title']).strip()
            if k in info and info[k][4]:
                r.setdefault('facts',{})[str(x['number'])]={'vote':info[k][4],'recommend':info[k][3]=='vorberatend' or 'empfehlung' in info[k][4].lower()}
            items.append([str(x['number']),text(html.fragment_fromstring(x['title'],create_parent=True)),bool(x.get('has_documents')),l,None,x.get('vorlagennummer') or ''])
    if items or j.get('agenda_items')==[]:r['items']=items
    for doc in j.get('documents') or []:
        if re.search('(?:protokoll|niederschrift) öffentlich',str(doc),re.I) and doc.get('documentUrl'):
            r['protocol']=local(l,doc['documentUrl'])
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
def merge(old,r):
    r['checked']=today
    if old:
        if r['items'] is not None and old.get('items') is not None:
            previous={v[1]:v for v in old['items']}
            for item in r['items']:
                prev=previous.get(item[1])
                item.extend([None]*(5-len(item)))
                item[4]=today if not prev else prev[4] if len(prev)>4 else None
        if r['day']!=old['day'] or r['time']!=old['time'] or r.get('endTime')!=old.get('endTime') or r['place']!=old['place']:r['changed']=today
        elif old.get('changed'):r['changed']=old['changed']
    return r
def collect(pair):
    import time
    c,prev=pair
    b=sources[c]
    old={x['url']:x for x in prev.get('sessions',[prev] if prev else []) if window(x['day'])}
    try:
        if c==LE:
            try:entries=le_calendar(b)
            except Exception as exc:
                from le_notices import URL,parse
                entries=[x for x in parse(fetch(URL)) if window(x['day'])]
                if not entries:raise
                if isinstance(exc,PortalLogin):
                    for entry in entries:entry['portalLogin']=True
                print('Leinfelden-Echterdingen: öffentliche Bekanntmachungen',len(entries))
        elif 'ris-portal.de' in b:entries=list(ris(b))
        elif 'gremien.info' in b:entries=list(grem(b))
        elif c=='Esslingen am Neckar':entries=list(ess(b))
        elif c in ('Altenriet','Schlaitdorf'):
            x=annual(b)
            entries=[dict(x,body='Gemeinderat')] if x else []
        else:return {}
    except Exception as e:
        print('Kalender nicht bestätigt',c,type(e).__name__)
        return dict(fetchFailed=True, sessions=[dict(x,stale=True,fetchFailed=True) for x in old.values()])
    result={}
    for r in entries:
        l=r['url']
        if l in result:continue
        try:
            if c==LE and not r['overview']:le_detail(r,html.fromstring(fetch(l)))
            elif 'gremien.info' in b:grem_detail(r)
            elif 'ris-portal.de' in b:ris_detail(r,html.fromstring(fetch(l)))
            elif c=='Esslingen am Neckar':
                ess_detail(r,html.fromstring(fetch(l)))
                add_protocol(r)
            if (c=='Owen' and r.get('items')==[] and old.get(l,{}).get('items')
                    and r['day']<today):
                result[l]=dict(old[l],stale=True,fetchFailed=True)
                continue
            result[l]=merge(old.get(l),r)
        except Exception as e:
            result[l]=dict(old.get(l,merge(None,r)),stale=True,fetchFailed=True)
        time.sleep(.25)
    for l,x in old.items():
        if l not in result and not x.get('overview'):
            if c==LE and any(v.get('notice') for v in result.values()):
                if not any((v['day'],v['time'])==(x['day'],x['time']) for v in result.values()):
                    result[l]=dict(x,stale=True)
            elif x['day']<today:result[l]=dict(x,fetchFailed=False)
    return dict(sessions=sorted(result.values(),key=lambda x:(x['day'],x['time'],x['body']))) if result else {}
def run(old):
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        return dict(zip(sources,pool.map(collect,[(c,old.get(c,{ })) for c in sources])))

def protocol_facts(r,raw):
    """Match only the public minutes section and a single unambiguous vote."""
    date=dt.date.fromisoformat(r['day']).strftime('%d.%m.%Y')
    if 'Beschlussprotokoll (öffentlich)' not in raw[:180] or date not in raw[:200]:return {}
    section=re.split(r'Beschlussprotokoll\s*[–-]\s*Öffentliche Sitzung',raw,maxsplit=1)
    if len(section)!=2:return {}
    parts=re.split(r'(?m)^\s*Tagesordnungspunkt[ \t]+',section[1])[1:]
    facts={}
    for x in r.get('items') or []:
        if len(x)<6 or not x[5]:continue
        matched=[p for p in parts if p.splitlines()[0].split()==[x[0],x[5]]]
        if len(matched)!=1:continue
        p=matched[0]
        if p.count('Beratungsergebnis:')!=1:continue
        line=p.split('Beratungsergebnis:')[1].strip().split('\n')[0].strip()
        if not re.fullmatch(r'(?:Einstimmig|Mehrheitlich (?:abgelehnt|angenommen)|Zur Kenntnis genommen)',line):continue
        fact={'vote':line,'recommend':bool(re.search(r'Dem Gemeinderat wird empfohlen',p,re.I))}
        budget=re.findall(r'Gesamtbudget für das Vorhaben in Höhe von ([0-9.]+(?:,\d{2})?) (?:Euro|EUR|€)',p)
        if len(budget)==1:fact['budget']=budget[0]
        facts[x[0]]=fact
    return facts

def add_protocol(r):
    link=r.get('protocol') or ''
    if not link.startswith('https://ris.esslingen.de/sdnetrim/') or not link.endswith('.pdf'):return
    try:
        pdf=subprocess.check_output(['curl','-fsS','--max-time','12','--max-filesize','8000000',link],timeout=15)
        if not pdf.startswith(b'%PDF'):return
        raw=subprocess.check_output(['pdftotext','-layout','-','-'],input=pdf,timeout=12).decode()
        r['facts']=protocol_facts(r,raw)
    except (OSError,ValueError,subprocess.SubprocessError):
        print('Protokoll nur als Link verfügbar',r['day'])

LE='Leinfelden-Echterdingen'

def le_month(base,h):
    import calendar
    months='Januar Februar März April Mai Juni Juli August September Oktober November Dezember'.split()
    name=text(h.get_element_by_id('selMonth'))
    month=(months.index(name)+1 if name in months else list(calendar.month_name).index(name))
    year=int(text(h.get_element_by_id('selYear')))
    day=None
    for tr in h.xpath('//div[@class="calendar"]//tr[td]'):
        cells=tr.xpath('./td')
        number=re.search(r'(\d{1,2})$',text(cells[0]))
        if number:day=dt.date(year,month,int(number[1])).isoformat()
        a=tr.xpath('./td[@class="textCol"]//a')
        if not day or not window(day) or not a:continue
        title=text(a[0])
        if not accepted(title) or re.search('abgesagt|entfällt|ausgefallen',text(tr),re.I):continue
        raw=re.sub('^(?:Sonder)?[Ss]itzung des ','',title.split(' - ')[0])
        body=raw.replace('Gemeinderats','Gemeinderat').replace('Technischen Ausschusses','Technischer Ausschuss').replace('ausschusses','ausschuss')
        time=text(cells[1])[:5]
        href=a[0].get('href','')
        detail=bool(re.match(r'^(?:\./)?to010\?SILFDNR=\d+',href))
        key=day+'-'+url.quote(body)+'-'+time
        link=local(base,href) if detail else url.urljoin(base,'si018')+'#'+key
        r=dict(meeting(day,time,text(cells[-1]),link),body=body,overview=not detail)
        span=re.match(r'(\d{1,2}:\d\d)\s*[-–—]\s*(\d{1,2}:\d\d)',text(cells[1]))
        if span:timespan(r,*span.groups())
        if ' - ' in title:r['note']=title.split(' - ',1)[1].replace('HH-Beratung','Haushaltsberatung')
        yield r

class PortalLogin(ValueError):pass

def le_calendar(base):
    from playwright.sync_api import TimeoutError as CalendarTimeout
    import time
    try:
        return le_calendar_once(base)
    except CalendarTimeout:
        # Restart the entire calendar, never merge a partially navigated month.
        print('Leinfelden-Echterdingen: Zeitlimit, zweiter Kalenderabruf')
        time.sleep(5)
        return le_calendar_once(base)

def le_calendar_once(base):
    from playwright.sync_api import sync_playwright
    import shutil
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
        p=browser.new_page(locale='de-DE')
        p.set_default_timeout(12000)
        response=p.goto(url.urljoin(base,'si010'),wait_until='domcontentloaded',timeout=30000)
        if (response is not None and response.ok and url.urlsplit(p.url).hostname==url.urlsplit(base).hostname
                and url.urlsplit(p.url).path.rstrip('/').endswith('/logon')):
            raise PortalLogin('Anmeldung erforderlich')
        if response is None or not response.ok or url.urlsplit(p.url).path.rstrip('/').endswith('/logon'):
            raise ValueError('Kalender nicht erreichbar')
        p.wait_for_selector('.calendar tr td',timeout=25000)
        entries=[]
        start=dt.date.fromisoformat(today)-dt.timedelta(days=90)
        back=int(today[:4])*12+int(today[5:7])-start.year*12-start.month
        for i in [*range(-back,0),*range(0,back+4)]:

            if i>=back+3:
                end=dt.date.fromisoformat(today)+dt.timedelta(days=100)
                if (end.year*12+end.month)-(int(today[:4])*12+int(today[5:7]))<4:break
            old=p.locator('#selMonth').inner_text()
            p.locator('#prevMonth' if i<0 else '#nextMonth').evaluate('e=>e.click()')
            p.wait_for_function("""old=>document.querySelector('#selMonth')?.innerText!==old && document.querySelector('.calendar tr td')""",arg=old)
            if i<-1:continue
            entries.extend(le_month(base,html.fromstring(p.content())))
        browser.close()
    if not entries:raise ValueError('Keine Kalenderdaten')
    return entries

def le_detail(r,h):
    if dt.date.fromisoformat(r['day']).strftime('%d.%m.%Y') not in text(h):raise ValueError('Datum')
    r['body']=text(h.get_element_by_id('sigremium'))
    items=[]
    facts={}
    for tr in h.xpath('//tr[td[contains(@class,"tonr")]]'):
        cells={a.get('class','').split()[0]:a for a in tr.xpath('./td[@class]') if a.get('class')}
        nr=re.fullmatch(r'Ö\s*(\d+(?:\.\d+)*\.?)',text(cells['tonr']))
        if not nr or 'tobetreff' not in cells:continue
        t=cells['tobetreff']
        links=t.xpath('.//a[contains(@href,"to020?")]/@href')
        ref=text(cells['tovonr']) if 'tovonr' in cells else ''
        items.append([nr[1],text(t),bool(ref or tr.xpath('.//a[contains(@href,".pdf")]')),local(r['url'],links[0]) if links else r['url'],None,ref])
        vote=text(cells['tobanr']) if 'tobanr' in cells else ''
        if vote in ('ungeändert beschlossen','geändert beschlossen','zur Kenntnis genommen','abgelehnt','zurückgestellt','vertagt','beschlossen'):
            facts[nr[1]]={'vote':vote}
    r.update(items=items,facts=facts)
    for a in h.xpath('//a[@href]'):
        if text(a)=='Beschlussprotokoll' and a.get('href').endswith('.pdf'):
            r['protocol']=local(r['url'],a.get('href'))
