"""Read public council PDFs in the private build workspace only."""
import collections, concurrent.futures, datetime, re, subprocess, time
from urllib.parse import urlsplit

HOSTS={'ris.esslingen.de','plochingen.gremien.info','filderstadt.gremien.info',
       'nuertingen.gremien.info','wernau.ris-portal.de','altbach.ris-portal.de',
       'frickenhausen.ris-portal.de'}

def fetch(url):
    if urlsplit(url).netloc not in HOSTS or not url.startswith('https://'):return ''
    time.sleep(.25)
    try:
        pdf=subprocess.check_output(['curl','-fsSL','--proto','=https','--max-redirs','3','--max-time','20','--retry','1','--max-filesize','25000000',url],timeout=48,stderr=subprocess.DEVNULL)
        if not pdf.startswith(b'%PDF'):return ''
        return subprocess.check_output(['pdftotext','-layout','-','-'],input=pdf,timeout=25,stderr=subprocess.DEVNULL).decode()
    except (OSError,subprocess.SubprocessError,UnicodeError):return ''

def clean(s,n=500):
    s=re.split(r'(?im)^\s*(?:mit freundlichen|gez\.|freundliche grüße|Anlagen?:|Unterschrift|Kontakt:|Für die Fraktion|Esslingen, den|Fraktionsvorsitz|Aufgrund Befangenheit)',s)[0]
    s=' '.join(s.replace('','•').split()).strip(' -')
    if len(s)>n:s=s[:n].rsplit(' ',1)[0]+' …'
    if re.search(r'@|\b(?:Herrn?|Frau|StRin|StR|IBAN|Telefon|Mobil|gez\.|Tel\.)\s|DE\s*\d{2}\s*\d{4}|https?://',s,re.I):return ''
    return s

def motion(row,s,url):
    s=s.replace('\f','\n')
    if 'Haushaltsantrag der FDP/Volt-Fraktion:' in s:
        body,why=re.split(r'\nBegründung:?',s.split('Haushaltsantrag der FDP/Volt-Fraktion:')[-1],1)
        pos=money=''
    else:
        if not re.search('H[AH]/'+row['k']+'/2026',s[:250]):return
        pos,tail=s.split('1. Zuordnung des Antrags',1)[1].split('2. Änderungsantrag',1)
        body,tail=tail.split('3. Beschreibung der finanziellen Auswirkungen inkl. Deckungsantrag',1)
        money,why=tail.split('4. Begründung',1)
    body=re.sub(r'^\s*Sehr geehrter Herr Oberbürgermeister,','',body)
    row.update(url=url,pos=clean(pos,220),body=clean(body,440),why=clean(why,300),money=clean(money,650),year='2026/27',extracted=True)

def council(row,u,s):
    if 'Gemeinderates' not in s[:200]:return
    if row.get('k') and 'HH/'+row['k']+'/2026' not in s:return
    day=re.search(r'\d\d\.\d\d\.2026',s[:200])[0]
    before,after=s.split('Beratungsergebnis:',1)
    decision=re.split(r'\n *Beschluss(?:antrag)? *\n',before)[1]
    vote=clean(after,400)
    d=clean(decision.split('Aufgrund Befangenheit')[0],700)
    if not d:return
    if 'Anschließend erfolgt die Abstimmung' in vote and 'Dieser wird mehrheitlich abgelehnt' in vote:
        state='Abgelehnt'
        d='Prüfauftrag und ursprünglicher Antrag wurden in getrennten Abstimmungen abgelehnt.'
    elif 'verwiesen' in d and 'Kenntnis' not in d and (not vote or 'Einstimmig' in vote or 'zugestimmt' in vote):
        state='Verwiesen'
    elif 'zugestimmt' not in vote and 'Einstimmig' not in vote:return
    elif 'abgelehnt' in d and 'beauftragt' in d:state='Teilweise abgelehnt'
    elif 'abgelehnt' in d or 'Ablehnung des Antrags' in d:state='Abgelehnt'
    elif 'angenommen' in d:
        state='Mit Änderungen angenommen' if re.search('Maßgabe|Änderungsantrag|Einschränkung',d) else 'Angenommen'
    elif 'beauftragt' in d:state='Verwaltungsauftrag'
    elif 'Kenntnis' in d:state='Kenntnisnahme'
    elif 'verwiesen' in d:state='Verwiesen'
    else:return
    if row['party']=='Gemeinsam':
        if 'CDU, Grüne, SPD, Freie Wähler und FDP/Volt' in d:row['party']='CDU, Grüne, SPD, Freie Wähler und FDP/Volt'
        elif 'Die Grünen und SPD' in d:row['party']='Grüne und SPD'
    row.update(final=u,date=day,state=state,vote=vote,decision=d,extracted=True)

def collection(row,s):
    c=row['city']
    page=int(row['url'].split('#page=')[1])
    pages=s.split('\f')
    part=pages[page-1]
    title=row['title']
    if c=='Plochingen':
        no=row['ref'].split('Nr. ')[1].split()[0]
        pattern=r'(?m)^\s*Antrag '+re.escape(no)+r'(?![\d.])'
        if len(re.findall(pattern,part))!=1:return
        block=re.split(pattern,'\n'.join(pages[page-1:page+2]),maxsplit=1)[1]
        block=re.split(r'(?m)^\s*Antrag \d',block)[0]
        match=re.search(r'Beschlussempfehlung des (?:ABTU|AVW):[^.]{5,260}\.',block)
        if match and clean(match[0]):row.update(state='Ausschussempfehlung',decision=clean(match[0].replace('-\n','')),extracted=True)
    if c=='Nürtingen' and '03.02.2026' in pages[0]:
        n=row['ref'].split('Nr. ')[1].split()[0]
        if n not in ('2','3','4','5','6'):return
        p=2 if n=='2' else 3
        block=re.split(r'(?m)^\s*'+n+r'\.\s+',pages[p-2]+'\n'+pages[p-1])
        if len(block)!=2:return
        block=re.split(r'(?m)^\s*\d+\.\s+',block[1])[0]
        vote=re.search(r'(Einstimmige Empfehlung|Mehrheitliche Empfehlung\s*\(.*?\)|Es erfolgt keine Abstimmung\.)',block)
        if not vote:return
        rec=re.search(r'Die Mittel.{0,220}?gestellt\.',block[vote.end():],re.S)
        row.update(state='Ohne Abstimmung' if 'keine Abstimmung' in vote[0] else 'Ausschussempfehlung',date='03.02.2026',vote=clean(vote[0]),decision=clean(rec[0]) if rec else clean(vote[0]),history=[['03.02.2026','Ausschuss',row['url'].split('#')[0]+'#page='+str(p)]],extracted=True)
    if c in ('Filderstadt','Wernau (Neckar)'):
        for keyword,anchor in [('Personalkostendeckel','verbindlichen Personalkostendeckel'),('FILharmonie','Zuschuss zum Ausgleich'),('Kinderhaus Sielmingen','Kinderhaus Sielmingen'),('Einwegverpackungssteuer','Die Einnahmen aus der Verpackungssteuer'),('Pflanztröge','27.000 Euro'),('Sach- und Dienstleistungen','Sach- und Dienstleistungen im Teilhaushalt')]:
            if keyword not in title or anchor not in part:continue
            i=part.index(anchor)
            line=part[part.rfind('\n',0,i)+1:].splitlines()
            money=clean(' '.join(line[:2]),300)
            if 'FILharmonie' in title:money='Widersprüchliche Betragsangabe. Bitte Original prüfen.'
            if 'Sach- und Dienstleistungen' in keyword:money=clean(' '.join(line[:3]))
            if 'Pflanztröge' in keyword:money=clean(part[max(0,i-120):i+32])
            if money:row.update(money=money,extracted=True)

def local(row,u,s):
    city=row['city']
    if city=='Altbach' and 'UWV-Fraktion' in s and 'Entschädigung' in s and 'nicht zu.' in s.split('Beschluss:')[-1]:
        row.update(state='Abgelehnt',date=re.search(r'am (\d\d\.\d\d\.2026)',s)[1],decision=clean(s.split('Beschluss:')[-1]),vote=clean(re.sub(r'\([^)]*\)','',s.split('Ohne weitere Diskussion')[-1].split('Beschluss:')[0])),final=u,extracted=True)
    elif city=='Frickenhausen' and 'Personalkosten strategisch' in s and 'einstimmig zugestimmt' in s:
        d,v=s.split('Beschluss:')[1].split('Abstimmungsergebnis:')
        if 'Kenntnis' in d and 'weiterentwickeln' in d:row.update(state='Verwaltungsauftrag',date=re.search(r'am (\d\d\.\d\d\.2026)',s)[1],decision=clean(d),vote=clean(v),final=u,extracted=True)
    elif city=='Nürtingen' and 'Zwischennutzung' in row['title'] and 'III. Einstimmiger Beschluss' in s:
        d=s.split('III. Einstimmiger Beschluss')[1].split('\f')[0]
        if 'Rümelinstraße' in d:row.update(state='Ausschussbeschluss',date=re.search(r'am (\d\d\.\d\d\.2026)',s)[1],decision=clean(d),vote='Einstimmig',final=u,extracted=True)

def enrich(rows,docs,reader=fetch):
    originals={u.split('/')[-1]:u for _,_,u,*_ in docs if u.startswith('https://ris.esslingen.de/')}
    jobs=collections.defaultdict(list)
    for r in rows:
        if r.get('k'):
            u=originals.get('Haushaltsantrag_HA-'+r['k']+'-2026.pdf')
            if u:jobs[u].append((r,'motion'))
            history=[]
            for _,_,url in r['history']:
                m=re.search(r'-oeffentlich-_(.+)_(\d\d\.\d\d\.2026)\.pdf$',url)
                if m:history.append([m[2],m[1].replace('_',' ').replace('fuer','für'),url])
            if history:r['history']=sorted(history,key=lambda h:h[0].split('.')[::-1])
        if '#page=' in r['url'] and r['city'] in ('Plochingen','Filderstadt','Wernau (Neckar)','Nürtingen'):
            jobs[r['url'].split('#')[0]].append((r,'collection'))
        if r['city']=='Esslingen am Neckar':
            links=[h[2] for h in r['history'] if '_Gemeinderat_' in h[2]]
            if links and (r.get('k') or len(r['history'])==1):jobs[links[-1]].append((r,'council'))
        elif r['history'] and r['city'] in ('Altbach','Frickenhausen','Nürtingen'):
            jobs[r['history'][0][2]].append((r,'local'))
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        for u,s in zip(jobs,pool.map(reader,jobs)):
            if not s:continue
            for row,kind in jobs[u]:
                try:
                    if kind=='motion':motion(row,s,u)
                    elif kind=='collection':collection(row,s)
                    elif kind=='council':council(row,u,s)
                    else:local(row,u,s)
                except (IndexError,ValueError,TypeError,AttributeError):continue
    print('Automatische Auswertung:',sum(bool(r.get('extracted')) for r in rows),'von',len(rows),flush=True)
