"""Incremental, per-city refresh of public metadata. Run from repository root."""
import re, json, html, subprocess, datetime as dt, sys, time, os
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlsplit,urljoin
from publish import load
from council_db import snapshot,save,validate

today=dt.datetime.now(ZoneInfo('Europe/Berlin')).date()
portal=load('cities.json')
rubin={'nuertingen':'Nürtingen','filderstadt':'Filderstadt','plochingen':'Plochingen'}
es='Esslingen am Neckar'
enabled=set(portal.values())|set(rubin.values())|{es}
optional='Nur Tagesordnungstitel'
def clean(s):return ' '.join(re.sub('<[^>]*>',' ',html.unescape(s)).replace('||',' ').split())
def get(u):
    time.sleep(.35)
    r=subprocess.run(['curl','-fsS','--proto','=https','--max-time','25','--retry','1','--max-filesize','10000000',u],capture_output=True,check=True)
    return r.stdout.decode('utf-8-sig')
def ensure(ok):
    if not ok:raise ValueError('Antwort unvollständig oder abweichendes Format')
def esslingen(rows):
    host='https://ris.esslingen.de/'
    start=get(host)
    a=re.search('href="([^"]+)"[^>]*>Aktuelle Anträge und Anfragen',start)
    ensure(a)
    updates={}
    for url,depth in [(urljoin(host,html.unescape(a[1])),3),(host+'vorlagen',3)]:
        for page in range(1,depth+1):
            ensure(url.startswith(host+'vorlagen'))
            body=get(url)
            count=0
            for row in re.findall('<tr class="row-[^>]+>(.*?)</tr>',body,re.S):
                m=re.search(r'column-betreff"><a href="([^"]+)"[^>]*>(.*?)</a>\s*- (.*?)<br/><span>(.*?)</span>',row,re.S)
                ensure(m)
                link,num,typ,title=m.groups()
                y=re.search('/(20[0-9]{2})',num)
                ensure(y and link.startswith(host) and clean(title))
                count+=1
                if 2022<=int(y[1])<=today.year:
                    updates[num]=[es,clean(typ),num,clean(title),int(y[1]),html.unescape(link),'','']
            ensure(count)
            nxt=re.search(f'aria-label="Seite {page+1} von [0-9]+ anzeigen" role="button" href="([^"]+)',body)
            if not nxt:break
            url=html.unescape(nxt[1])
    return list(updates.values())+[r for r in rows if r[2] not in updates]

def ris_items(text,event,city):
    ensure('Sitzung' in text and 'class="top-item"' in text)
    output=[]
    for part in text.split('<div class="top-item">')[1:]:
        m=re.search(r'<p>\s*<span>(.*?)</span>\s*<span>(.*?)</span>',part,re.S)
        ensure(m)
        number,title=map(clean,m.groups())
        nums=re.findall(r'doc-title">\s*Sitzungsvorlage \(([^)]+)\)',part)
        typ='Sitzungsvorlage' if nums else 'Tagesordnungspunkt' if 'data-top-title=' in part else optional
        ref=' · '.join(filter(None,[event['label'].split()[0],'TOP '+number,', '.join(nums)]))
        if city==portal['bissingen-teck']:
            if not nums:continue
            ref=nums[0]
        if title:output.append((typ,ref,title))
    ensure(output)
    return output
def meetings(city,rows):
    # Revisit newly published and recently changed meetings. Older records stay archived.
    start=max(dt.date(2022,1,1),min(today-dt.timedelta(days=45),dt.date.fromisoformat(status.get(city,{}).get('checked','2026-12-14'))))
    key=next(k for k,c in {**portal,**rubin}.items() if c==city)
    ris=key in portal
    host='https://'+key+('.ris-portal.de' if ris else '.gremien.info')
    api=host+'/api.php?json=true&platform=web&id='
    batches={}
    for year in range(start.year,today.year+1):
        if ris:
            cal=host+('/web/ratsinformation' if key=='beuren' else '')+'/sitzungen?p_p_id=RisSitzung&p_p_lifecycle=2&p_p_state=normal&p_p_mode=view&p_p_cacheability=cacheLevelPage&_RisSitzung_resource=loadSessions'
            events=json.loads(get(cal+f'&_RisSitzung_year={year}&_RisSitzung_month=6&_RisSitzung_day=1&_RisSitzung_filterGremiumIds=&_RisSitzung_filterTypeOfRisCalendarItems=&_RisSitzung_viewMode=year'))
        else:
            events=json.loads(get(api+f'calendar&from={year}-01&to={year}-12&action=get&view=list&body_id='))['meetings']
        ensure(isinstance(events,list))
        for event in events:
            date=(event['start'][:10] if ris else event['datum'])
            if not start<=dt.date.fromisoformat(date)<=today:continue
            if ris:
                url=event.get('sessionLink','')
                if not url:continue
                ensure(url.startswith(host+'/'))
                body=get(url)
                if 'class="top-item"' not in body and 'Sitzung' in body and not any(r[5]==url for r in rows):continue
                # Some portals temporarily empty a previously published agenda.
                # Preserve the archived rows only for this exact past meeting.
                if (date<today.isoformat() and 'class="top-item"' not in body
                        and 'Tagesordnungspunkte noch nicht vorhanden' in clean(body)
                        and dt.date.fromisoformat(date).strftime('%d.%m.%Y') in body
                        and any(r[5]==url and len(r)>8 and r[8]==date for r in rows)):
                    batches[url]=[r for r in rows if r[5]==url]
                    retained.add((city,date))
                    continue
                items=ris_items(body,event,city)
            else:
                mid=int(event['id']);url=host+'/meeting/'+str(mid)
                o=json.loads(get(api+f'meetings&action=get&meeting_id={mid}&with_agenda_item_documents=true'))
                ensure(o['datum']==date)
                if os.getenv('RUNNER_TEMP'):
                    # The private build consumes only the public fields in compact().
                    from flow_store import compact
                    tmp=Path(os.environ['RUNNER_TEMP'])/'rr-meetings'
                    tmp.mkdir(mode=0o700,exist_ok=True)
                    (tmp/(key+'-'+str(mid)+'.json')).write_text(json.dumps(compact(o)))
                items=[('Tagesordnungspunkt' if x.get('documents') or x.get('has_documents') else optional,'TOP '+str(x['number'])+' · '+o['gremium_1'],clean(x['title'])) for x in o['agenda_items'] if x.get('title')]
            fresh=[[city,t,n,h,year,url,'','',date] for t,n,h in dict.fromkeys(items)]
            if not fresh and any(r[5]==url for r in rows):raise ValueError('Leere Sitzung')
            batches[url]=fresh
    old={r[5] for r in rows if len(r)>8 and r[8]>=start.isoformat()}
    ensure(not old.difference(batches))
    new=[r for items in batches.values() for r in items]
    if city==portal['bissingen-teck']:
        older={r[2] for r in rows if r[5] not in batches}
        new=list({r[2]:r for r in reversed(new) if r[2] not in older}.values())
    return sorted(new,key=lambda r:r[8],reverse=True)+[r for r in rows if r[5] not in batches]

retained=set()
status={}
def update(only=None):
    global status
    retained.clear()
    sources,status=snapshot()
    failures=[]
    for city in sorted(enabled):
        if only and city not in only:continue
        f,old=sources[city]
        try:
            new=esslingen(old) if city==es else meetings(city,old)
            ensure(len(new)>=len(old)*.95 and all(r[3] and r[5].startswith('https://') for r in new))
            print(city,len(old),'→',len(new),flush=True)
            validate(city,new)
            sources[city]=(f,new)
            if any(c==city for c,d in retained):
                status.setdefault(city,{})['error']=today.isoformat()
                print('::warning::',city,'Archiv-Tagesordnung beibehalten:',sorted(d for c,d in retained if c==city))
            else:
                status[city]={'checked':today.isoformat()}
        except Exception as exc:
            status.setdefault(city,{})['error']=today.isoformat()
            failures.append(city)
            frame=exc.__traceback__
            while frame.tb_next and frame.tb_next.tb_frame.f_code.co_name!='ensure':
                frame=frame.tb_next
            print('::warning::',city,type(exc).__name__,frame.tb_frame.f_code.co_name,frame.tb_lineno,flush=True)
    save(sources,status)
    if failures:print('Archivstand beibehalten:',failures)
    return failures
def main(args):
    errors=update(args)
    if errors:
        # Keep targeted updates strict. A scheduled batch can publish the
        # validated towns only if the failed towns retain a visible error.
        # publish.py propagates these flags to daily.review and retry.
        if args or len(errors)==len(enabled):
            sys.exit(1)
        _, persisted=snapshot()
        for city in enabled:
            meta=persisted.get(city,{})
            if city in errors or any(c==city for c,d in retained):
                ensure(meta.get('error')==today.isoformat())
            else:
                ensure(meta.get('checked')==today.isoformat() and not meta.get('error'))
        print(f'::warning::Teilaktualisierung – {len(enabled)-len(errors)} von {len(enabled)} Ratsquellen bestätigt. Bei den übrigen bleibt der Archivstand erhalten.')

    # Report only confirmed empty historical agendas from a completed import.
    if not args and retained and os.getenv('GITHUB_ENV'):
        held=sorted(d for c,d in retained if c=='Owen' and c not in errors)
        with open(os.environ['GITHUB_ENV'],'a') as out:
            print('RR_OWEN_ARCHIVE='+json.dumps(held),file=out)

if __name__=='__main__':
    main(sys.argv[1:])
