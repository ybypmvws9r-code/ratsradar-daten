"""Public metadata only. Keep the last confirmed edition inside the encrypted calendar."""
from calendar_sync import (sources,fetch,text,local,meeting,ess_detail,today,html,dt,
                           concurrent,re,url,json,ZoneInfo)
from pathlib import Path
import subprocess
REGION='Region Stuttgart'
EXTRA=['Altenriet','Schlaitdorf','Aichwald','Hochdorf','Dettingen u.T.','Kohlberg','Lenningen','Lichtenwald','Leinfelden-Echterdingen']
PAPERS={'Aichwald':'https://www.aichwald.de/start/rathaus+_+service/amtsblatt.html',
        'Dettingen u.T.':'https://www.dettingen-teck.de/amtsblatt_online.html'}
if today[:4]>'2026':
    PAPERS.update({'Wendlingen a.N.':'https://www.wendlingen.de/rathaus-service/s-blaettle/online-lesen/s-blaettle-als-pdf-'+today[:4],
                   'Reichenbach a.d.F.':'https://www.reichenbach-fils.de/rathaus-service/aktuelles/reichenbacher-anzeiger'})
def day(s):
    m=re.search(r'(\d{1,2})\.\s*(\d{1,2})\.\s*(20\d\d)',s)
    if m:return dt.date(int(m[3]),int(m[2]),int(m[1])).isoformat()
def recent(d,days=45):
    return d and d>='2026-01-01' and -days<=(dt.date.fromisoformat(d)-dt.date.fromisoformat(today)).days<=100
def page(u):
    return html.fromstring(fetch(u))
def row(c,d,t,ref,title,u):
    return [c,t,ref,title[:450],int(d[:4]),u,'','',d]
def council(d,u,items,body='Gemeinderat'):
    return dict(meeting(d,'','',u,items),body=body,checked=today)
def regional(previous=()):
    known={r["url"]:r for r in previous}
    seen=set()
    historical=0
    base='https://region-stuttgart.ratsinfomanagement.net/termine'
    events=re.sub(r'\r?\n[ \t]','',fetch(base+'/ics/SD.NET_RIM.ics')).split('BEGIN:VEVENT')[1:]
    pending=[]
    for event in events:
        f={k.split(';')[0]:v for k,_,v in (s.partition(':') for s in event.splitlines())}
        if f.get('STATUS')=='CANCELLED' or re.search('nicht.?öffentlich|abgesagt|entfällt',f.get('SUMMARY',''),re.I):continue
        d=dt.datetime.strptime(f['DTSTART'].rstrip('Z'),'%Y%m%dT%H%M%S')
        if f['DTSTART'].endswith('Z'):d=d.replace(tzinfo=dt.timezone.utc).astimezone(ZoneInfo('Europe/Berlin'))
        m=re.search(r'https://[^\s\\]+',f.get('DESCRIPTION',''))
        if not m or d.year<2025:continue
        link=local(base,m[0])
        if link in seen:continue
        seen.add(link)
        r=council(d.date().isoformat(),local(base,m[0]),None,f['SUMMARY'])
        r['time']=d.strftime('%H:%M')
        old=known.get(link,{})
        past=r['day']<today
        if past and not recent(r['day'],90) and 'publicDocs' in old and old.get('items') and not old.get('stale') and old['day']==r['day']:
            yield old
            continue
        pending.append((r,old,past))
    # Prefer upcoming sessions and recent history. Stop on access denial.
    def priority(entry):
        r,old,past=entry
        day=int(r['day'].replace('-',''))
        return (past, old.get('attempt','') if past else '', -day if past else day)
    failures=0
    for r,old,past in sorted(pending,key=priority):
        link=r['url']
        if failures<3 and (not past or historical<12):
            try:
                if past:historical+=1
                r['attempt']=today
                docs={}
                ess_detail(r,page(link),docs)
                if r.get('protocol'):docs[r['protocol']]='Öffentliches Protokoll'
                r['publicDocs']=docs
            except Exception as error:
                r['stale']=True
                failures+=3 if getattr(error,'code',None) in (403,429) or getattr(error,'returncode',None)==22 else 1
        elif old.get('attempt'):r['attempt']=old['attempt']
        if not r.get('items') and old.get('items') and old['day']==r['day']:
            r.update(publicDocs=old.get('publicDocs',{}),items=old['items'],checked=old.get('checked'),stale=True,protocol=old.get('protocol'))
        yield r
def documents(c,b):
    if c in ('Altenriet','Schlaitdorf'):
        a=next(a for a in page(b).xpath('//a[@href]') if re.match('Sitzungen ab 20|Sitzungsunterlagen',text(a)))
        u=local(b,a.get('href'))
        d=None
        for a in page(u).xpath('//h2|//h3|//h4|//a[@href]'):
            if a.tag!='a':
                d=day(text(a));continue
            label=re.split(r'PDF-Dokument|\(PDF',text(a))[0].strip()
            if not recent(d,90) or not re.search('DSÖ|Einladung|Vorlage',label) or '.pdf' not in a.get('href').lower():continue
            link=local(u,a.get('href'))
            title=url.unquote(link.split('/')[-1][:-4]).replace('_',' ') if c=='Altenriet' else label
            yield row(c,d,'Sitzungsunterlage',label[:60],title,link)
    elif c=='Hochdorf':
        for a in page(b).xpath('//h3'):
            d=day(text(a))
            if recent(d,90):
                sub=a.xpath('following::strong[preceding::h3[1]=$h]',h=[a])
                yield row(c,d,'Sitzungsbericht',c,' · '.join([text(a)]+[text(x) for x in sub if 14<len(text(x))<120]),b)
    else:
        u=local(b,'sitzungsberichte' if c=='Kohlberg' else 'aus_dem_gemeinderat.html')
        for a in page(u).xpath('//a[@href]'):
            d=None if c=='Kohlberg' else day(text(a))
            if c=='Kohlberg':
                m=re.search(r'vom-(\d\d)(\d\d)(20\d\d)',a.get('href'))
                if m:d=day('.'.join(m.groups()))
            if recent(d,90) and re.search('sitzung|gemeinderat',a.get('href'),re.I):
                yield row(c,d,'Sitzungsbericht',c,'Gemeinderatssitzung '+d if c=='Kohlberg' else text(a),local(u,a.get('href')))
def lichtenwald(b):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='/usr/bin/google-chrome' if Path('/usr/bin/google-chrome').exists() else '/usr/bin/chromium')
        a=browser.new_page(locale='de-DE')
        a.set_default_timeout(35000)
        with a.expect_response(lambda r:'fetch-overview' in r.url and 'all_past' in r.url and r.request.method!='OPTIONS') as res:
            a.goto(b+'#/councilservice/session/list',wait_until='domcontentloaded')
            try:a.get_by_text('Ablehnen',exact=True).first.click(timeout=6500)
            except Exception:pass
            a.locator('.kool-choiz-select-one').filter(has_text='nächsten 12 Monate').last.click()
            a.get_by_text('Alle vergangenen Einträge',exact=True).last.click()
        for e in res.value.json()['data']['entries']:
            d=e['recurrence_start']
            if not recent(d,90):continue
            path=str(int(e['id']))+'/'+d
            u=b+'#/councilservice/entry/view/'+path
            with a.expect_response(lambda r:'/entry/fetch/id/'+path.replace('/','/start/') in r.url and r.request.method!='OPTIONS') as response:
                a.evaluate('(hash)=>location.hash=hash',u.split('#')[1])
            topics=response.value.json()['data']['entry']['topics']
            items=[[str(t['numeration']),t['label'],bool(t.get('documents-topic')),u,None,''] for t in topics if t['visibility']==1 and t['label']]
            if items:
                session=council(d,u,items)
                # Retain only public document paths from the rendered agenda.
                session['publicFiles']=[
                    [str(t['numeration']),t['label'],doc['link']]
                    for t in topics if t['visibility']==1 and t['label']
                    for doc in (t.get('documents-topic') or [])
                    if (doc.get('link') or '').startswith('councilservice/')
                    and doc['link'].lower().endswith('.pdf')]
                yield session
def agendas(c,b):
    if c=='Lichtenwald':
        yield from lichtenwald(b);return
    aich=c=='Aichwald'
    if aich:
        first=dt.date.fromisoformat(today).replace(day=1)
        months=[first,first+dt.timedelta(days=32)]
        while months[0]>dt.date.fromisoformat(today)-dt.timedelta(days=90):
            months.insert(0,(months[0]-dt.timedelta(days=1)).replace(day=1))
        pages=[b+d.strftime('?__cjahr=%Y&__cmonat=')+str(d.month)+'&__canz=1&__cselect=0' for d in months]
    else:pages=[local(b,'meeting_period_overview_doc.xsp')]
    seen=set()
    for listing in pages:
        for a in page(listing).xpath('//a[@href]'):
            href=a.get('href')
            if ('si0057.php?' if aich else 'meeting_doc.xsp?') not in href:continue
            u=local(b,href)
            if u in seen:continue
            seen.add(u)
            if len(seen)>22:return
            if not aich:
                parent=a.xpath('ancestor::tr[1]')
                d=day(text(parent[0])) if parent else None
                if not recent(d,90) or 'öffentlich' not in text(a).lower() or 'nicht' in text(a).lower():continue
            h=page(u)
            dates=h.xpath('//title' if aich else '//*[contains(@id,":StartDate")]')
            if aich:d=day(text(dates[0])) if dates else None
            if not recent(d,90):continue
            items=[]
            for n in h.xpath('//td[@class="tofnum" or @class="meetingSubNoC"]'):
                tr=n.getparent()
                title=tr.xpath('.//td[@class="tobetr"]/div|.//span[contains(@id,":subjectColumn:subject")]')
                if not title or (aich and not text(n).startswith(('Ö','�'))):continue
                items.append([text(n),text(title[0]),bool(tr.xpath('.//a[@href]')),u,None,''])
            if items:
                name=text(h.xpath('//title')[0]) if aich else text(a)
                yield council(d,u,items,'Gemeinderat' if 'gemeinderat' in name.lower() else 'Öffentliche Sitzung')
def paper(c):
    b=PAPERS[c]
    for a in page(b).xpath('//a[@href]'):
        href=a.get('href')
        m=re.search(r'/(\d{1,2})_(20\d\d)\.pdf$',href) if c.startswith('Dettingen') else re.search(r'Aichwald_KW(\d{1,2})\.pdf$',href)
        if c.startswith(('Reichenbach','Wendlingen')):
            if today[:4] not in href or not href.lower().endswith('.pdf'):continue
            m=re.search(r'KW[_-]?(\d{1,2})',href,re.I)
        if not m:continue
        week=int(m[1])
        year=int(m[2]) if c.startswith('Dettingen') else dt.date.fromisoformat(today).isocalendar().year
        if not c.startswith('Dettingen') and week>48 and today[5:7]=='01':year-=1
        if year<2026:continue
        d=dt.date.fromisocalendar(year,week,1).isoformat()
        if not recent(d) or abs((dt.date.fromisoformat(d)-dt.date.fromisoformat(today)).days)>42:continue
        yield row(c,d,'Amtsblatt','Ausgabe KW '+str(week),'Amtsblatt '+c+' · Kalenderwoche '+str(week)+' · Ausgabenlink ohne Volltext',local(b,href))
def local_sessions(name,rows,older):
    # A dated report proves a past meeting, not the content of its agenda.
    fallback={}
    for r in rows:
        if r[1]=='Sitzungsbericht' and r[8]<=today and 'gemeinderat' in r[3].lower():
            fallback[r[8]]=council(r[8],r[5],None)
    if name=='Kohlberg':return list(fallback.values())
    if name=='Dettingen u.T.':
        u=local(sources[name],'sitzungstermine.html')
        try:
            for d in re.findall(r'\b\d\d\.\d\d\.20\d\d\b',text(page(u))):
                if recent(day(d),90):fallback[day(d)]=council(day(d),u,None)
        except (ValueError,subprocess.SubprocessError):pass
    import kommone as k
    host='hochdorf' if name=='Hochdorf' else 'dettingen-teck'
    result=k.scan(k.Client(host),{},today,municipal=True)
    found={}
    for x in result['sessions']:
        url=k.base(host)+x['id']
        items=[[t['top'],t['title'],bool(t['docs']),url] for t in x['items'] if t['title']]
        body=' / '.join(x['groups'])
        if 'gemeinderat' in body.lower():fallback.pop(x['date'],None)
        found[url]=dict(council(x['date'],url,items or None),body=body)
    for s in older.get('sessions',[]):
        if not recent(s['day'],90) or not s['url'].startswith(k.base(host)):continue
        new=found.get(s['url'])
        if (new and s.get('items') and not new.get('items')) or (not new and (result['failed'] or not result['lists']) and s['day']<today):
            found[s['url']]=dict(s,stale=True)
            if 'gemeinderat' in s['body'].lower():fallback.pop(s['day'],None)
    return list(found.values())+list(fallback.values())

def refresh(calendar,previous):
    def one(name):
        older=previous.get(name,{})
        try:
            rows=[];sessions=[]
            if name==REGION:sessions=list(regional(older.get('sessions',[])))
            elif name.startswith('Blatt '):rows=list(paper(name[6:]))
            elif name in ('Aichwald','Lenningen','Lichtenwald'):sessions=list(agendas(name,sources[name]))
            elif name=='Leinfelden-Echterdingen':
                sessions=[s for s in calendar.get(name,{}).get('sessions',[]) if s.get('items') and not s.get('stale')]
            elif name in ('Dettingen u.T.','Hochdorf','Kohlberg'):
                try:rows=list(documents(name,sources[name]))
                except subprocess.SubprocessError:rows=older.get('rows',[])
                sessions=local_sessions(name,rows,older)
            else:rows=list(documents(name,sources[name]))
            if not rows and not sessions:
                if name!='Dettingen u.T.':raise ValueError('Keine aktuellen Angaben')
                # Only a recognisable, dated archive can confirm a publication gap.
                archive=page(local(sources[name],'aus_dem_gemeinderat.html'))
                years=[int(m[1]) for a in archive.xpath('//a[@href]')
                       if (m:=re.fullmatch(r'Berichte aus den Sitzungen (20[0-9]{2})',text(a)))]
                if not years or max(years)>=int(today[:4]):raise ValueError('Archiv prüfen')
                return dict(rows=older.get('rows',[]),sessions=older.get('sessions',[]),
                            checked=today,archiveThrough=max(years))
            if name=='Leinfelden-Echterdingen':
                checked=max((s.get('checked','') for s in sessions),default='')
            else:checked=today
            print(name,len(rows),'Einträge',len(sessions),'Sitzungen',flush=True)
            # Archive confirmed metadata without retaining withdrawn future events.
            past=[r for r in older.get('rows',[]) if r[8]<today and not recent(r[8],90 if name in EXTRA else 45)]
            saved=[r for r in older.get('sessions',[]) if r['day']<today and not recent(r['day'],90 if name in ('Aichwald','Lenningen','Lichtenwald','Dettingen u.T.','Hochdorf','Kohlberg') else 45)]
            if name==REGION:
                first=min(x['day'] for x in sessions)
                saved=[x for x in saved if x['day']<first and x['url'] not in {s['url'] for s in sessions}]
            return dict(rows=past+list({(r[8],r[5]):r for r in rows}.values()),sessions=saved+sessions,checked=checked)
        except Exception as e:
            print('::warning::',name,'keine aktuellen Daten bestätigt',type(e).__name__,flush=True)
            return dict(older,error=today)
    names=EXTRA+[REGION]+['Blatt '+c for c in PAPERS]
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        result=dict(zip(names,pool.map(one,names)))
    entry=result[REGION]
    old=previous.get(REGION,{}).get('index',{})
    try:
        from region_sources import update
        entry['index']=update(old,entry.get('sessions',[]))
    except Exception as error:
        print('::warning::Regionalquellen nicht aktualisiert',type(error).__name__,flush=True)
        entry['index']=dict(old,error=today)
    return result
