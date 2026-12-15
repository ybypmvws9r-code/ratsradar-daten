"""Generate a static search index. Do not copy raw documents to the site."""
import gzip,json,re,unicodedata,datetime,os,sys,hashlib
from pathlib import Path
from array import array
from collections import defaultdict,Counter
from catalog import catalog,rows_of
import fetch

allowed=set(Path(__file__).with_name("begriffe.txt").read_text().lower().replace("ß","ss").split())
def category(label):
 for pattern,name in [("anlage|gutachten|anhang","Anlage"),("vorlage|antrag","Vorlage oder Antrag"),("beschluss|niederschrift|protokoll","Beschluss oder Protokoll")]:
  if re.search(pattern,label,re.I):return name
 return "Unterlage"
def encode(o):
 return json.dumps(o,ensure_ascii=False,separators=(',',':')).encode()
def write(out,stem,data):
 raw=gzip.compress(encode(data),compresslevel=5,mtime=0)
 name=stem+'-'+fetch.digest(raw)[:16]+'.bin'
 if not (out/name).exists():(out/name).write_bytes(raw)
 return name
def normalize(s):
 s=unicodedata.normalize('NFKC',s).replace('\xad','')
 s=re.sub(r'(?<=[a-zäöüß])-\s*\n\s*(?=[a-zäöüß])','',s)
 return ' '.join(s.split())
# Only verified public subject headings are released. Source revisions require review.
PILOT = {'0081b5e040f6f8dbbcfbc5ccecacf7cd506516fcf8e0816af10cfa8c73368801': ['Plochingen',
                                                                      [['CDU-Wahlgemeinschaft',
                                                                        '1',
                                                                        1,
                                                                        'Wettbewerb Bahnhofsvorplatz'],
                                                                       ['CDU-Wahlgemeinschaft', '2', 1, 'Gestaltungsbeirat'],
                                                                       ['CDU-Wahlgemeinschaft',
                                                                        '3',
                                                                        2,
                                                                        'Hauptsatzung und Baugenehmigungen'],
                                                                       ['CDU-Wahlgemeinschaft', '4', 3, 'Masterplan Wohnen'],
                                                                       ['CDU-Wahlgemeinschaft',
                                                                        '5',
                                                                        3,
                                                                        'Anwendung des Bauturbos'],
                                                                       ['CDU-Wahlgemeinschaft',
                                                                        '6',
                                                                        4,
                                                                        'Zusammenarbeit mit Bürgerenergiegenossenschaft'],
                                                                       ['CDU-Wahlgemeinschaft', '7', 5, 'Grundsteuer A'],
                                                                       ['CDU-Wahlgemeinschaft',
                                                                        '8',
                                                                        5,
                                                                        'Weiterentwicklung der Friedhöfe'],
                                                                       ['CDU-Wahlgemeinschaft', '9', 6, 'Volkstrauertag'],
                                                                       ['CDU-Wahlgemeinschaft',
                                                                        '10',
                                                                        6,
                                                                        'Sach- und Dienstleistungskosten'],
                                                                       ['SPD', '1', 7, 'Bushaltestelle Kapelle'],
                                                                       ['SPD', '2', 8, 'RS4 und innerstädtisches Radnetz'],
                                                                       ['SPD', '3', 8, 'Europa-Platz'],
                                                                       ['SPD', '4', 9, 'Bäche sichtbar machen'],
                                                                       ['SPD', '5', 9, 'Bußgeld für Zigarettenkippen'],
                                                                       ['SPD',
                                                                        '6',
                                                                        10,
                                                                        'Plastikzäune und künstliche Bepflanzung'],
                                                                       ['SPD', '7', 11, 'Wallboxen und Photovoltaik'],
                                                                       ['SPD', '8', 12, 'Grundsteuer C'],
                                                                       ['SPD', '9', 13, 'Öffnungszeiten der Galerie'],
                                                                       ['SPD', '10', 13, 'Ehrenamtskarte'],
                                                                       ['SPD', '11', 14, 'Weiteres Amt'],
                                                                       ['SPD', '12', 15, 'Zukunftswerkstatt grüne Inseln'],
                                                                       ['SPD', '13', 16, 'Kinder- und Jugendbeteiligung'],
                                                                       ['ULP', '1', 16, 'Zaun Bismarckstraße'],
                                                                       ['ULP', '2', 17, 'Behindertenparkplatz Esslinger Straße'],
                                                                       ['ULP', '3', 18, 'Verkehrsberuhigung Häfnergasse'],
                                                                       ['ULP', '4', 18, 'Passage Marktstraße'],
                                                                       ['ULP', '5', 18, 'Sonnenschutz'],
                                                                       ['ULP', '6', 19, 'Wiederbesetzungssperre'],
                                                                       ['ULP', '7', 20, 'Blaue Reihe'],
                                                                       ['ULP', '8', 21, 'Teilnahme an der CMT'],
                                                                       ['ULP',
                                                                        '9',
                                                                        21,
                                                                        'Externe Dienstleistungen und Sachkosten'],
                                                                       ['ULP', '10', 22, 'Anwohnerparken Stumpenhof'],
                                                                       ['ULP', '11', 22, 'Waldlehrpfad Stumpenhof'],
                                                                       ['ULP', '12', 24, 'Dokumentation im Haushalt'],
                                                                       ['ULP', '13', 25, 'Zweckgebundene Rücklagen'],
                                                                       ['ULP', '14', 25, 'Instandhaltungsplan'],
                                                                       ['ULP', '15', 25, 'Externe Kosten 2023 und 2024'],
                                                                       ['ULP', '16', 26, 'Umsatz der Jahresbaufirmen'],
                                                                       ['ULP', '17', 26, 'Wettbewerb Unteres Schulzentrum'],
                                                                       ['ULP', '18', 27, 'Stadtfriedhof'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '1',
                                                                        28,
                                                                        'Personalkosten und Stellenbesetzung'],
                                                                       ['Bürgerliste Plochingen', '2', 28, 'Hausmeisterstellen'],
                                                                       ['Bürgerliste Plochingen', '3', 28, 'Hausmeisterbedarf'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '4',
                                                                        29,
                                                                        'Personal im Gebäudemanagement'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '5',
                                                                        29,
                                                                        'Kindergarten St. Konrad'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '6',
                                                                        30,
                                                                        'Vollkosten Tourismus'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '7',
                                                                        30,
                                                                        'Mitgliedschaft im Städtetag'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '8',
                                                                        31,
                                                                        'Software im Gebäudemanagement'],
                                                                       ['Bürgerliste Plochingen', '9', 31, 'Altspeiseöl sammeln'],
                                                                       ['Bürgerliste Plochingen', '10', 32, 'Ladenleerstand'],
                                                                       ['Bürgerliste Plochingen', '11', 33, 'Schulwegsicherheit'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '12',
                                                                        34,
                                                                        'Gebühren der Stadthalle'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '13',
                                                                        34,
                                                                        'Rahmenvereinbarung Rechtsberatung'],
                                                                       ['Bürgerliste Plochingen', '14', 35, 'Externe Kosten'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '15',
                                                                        35,
                                                                        'Aufträge an Baufirmen'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '16',
                                                                        35,
                                                                        'Bürgerbegehren Hallenbad'],
                                                                       ['Bürgerliste Plochingen',
                                                                        '17',
                                                                        36,
                                                                        'Lärmschutz am Teckplatz'],
                                                                       ['OGL', '1', 36, 'Dekarbonisierungsplan'],
                                                                       ['OGL', '2a', 37, 'ZOB – Sanierungsmittel'],
                                                                       ['OGL', '2b', 37, 'ZOB – Schutzdach'],
                                                                       ['OGL', '3', 38, 'Investitionsbudget ÖPNV'],
                                                                       ['OGL', '4', 38, 'Esslinger Straße'],
                                                                       ['OGL', '5', 39, 'Strombilanzkreismodell'],
                                                                       ['OGL', '6', 39, 'Grundsteuer C'],
                                                                       ['OGL', '7', 40, 'Parkgebühren'],
                                                                       ['OGL', '8', 40, 'Begrünung des DB-Parkhauses'],
                                                                       ['OGL', '9', 41, 'Bebauungsplan Eisenbahnstraße'],
                                                                       ['OGL', '10', 41, 'Kronenareal'],
                                                                       ['OGL', '11', 42, 'Gemeinsame Bewerbung mit Wernau'],
                                                                       ['OGL', '12', 43, 'Ratsitzungen als Podcast']]],
 '37009e60b5a75dd9e1d13644eea514901d3647ce8e9622d7faea813452701236': ['Aichwald',
                                                                      [['CDU',
                                                                        '1.1',
                                                                        1,
                                                                        'Betreutes Wohnen im Seniorenzentrum Schanbach'],
                                                                       ['CDU',
                                                                        '1.2',
                                                                        2,
                                                                        'Natürliche Beschattung von Außenanlagen'],
                                                                       ['CDU',
                                                                        '1.3',
                                                                        2,
                                                                        'Schule Aichelberg – Neubau oder Sanierung'],
                                                                       ['CDU', '1.4', 2, 'Zukunft der Feuerwehr'],
                                                                       ['CDU', '1.5', 3, 'Infrastruktur im Fuchsbühl'],
                                                                       ['Freie Wähler',
                                                                        '2.1',
                                                                        4,
                                                                        'Bürgerbeteiligung und Innovationsförderung'],
                                                                       ['Freie Wähler', '2.2', 5, 'Jugendhaus als Treffpunkt'],
                                                                       ['Freie Wähler', '2.3', 6, 'Seniorenzentrum'],
                                                                       ['Freie Wähler', '2.4', 7, 'Wohnmobilstellplätze'],
                                                                       ['SPD', '3.1', 7, 'Ehrenamtskarte'],
                                                                       ['SPD', '3.2', 8, 'Kommunale Wärmewende'],
                                                                       ['SPD', '3.3', 8, 'Entlastung von Familien'],
                                                                       ['SPD',
                                                                        '3.4',
                                                                        9,
                                                                        'Orientierung für Anlieferungen und Rettungsdienste'],
                                                                       ['SPD', '3.5', 10, 'Warnung der Bevölkerung'],
                                                                       ['Grüne', '4.1', 11, 'Demokratie und Bürgerbeteiligung'],
                                                                       ['Grüne',
                                                                        '4.2',
                                                                        11,
                                                                        'Gemeinsame Beschaffung mit Nachbargemeinden'],
                                                                       ['Grüne',
                                                                        '4.3',
                                                                        12,
                                                                        'Bündelausschreibung für klimafreundliche Energie'],
                                                                       ['Grüne', '4.4', 12, 'Wohnraum in Einfamilienhäusern'],
                                                                       ['Grüne',
                                                                        '4.5',
                                                                        12,
                                                                        'Ehrenamtliche Pflege von Freizeitflächen'],
                                                                       ['Grüne',
                                                                        '4.6',
                                                                        13,
                                                                        'Nachnutzung des Kindergartengrundstücks Aichschieß'],
                                                                       ['Grüne', '4.7', 13, 'Notfallkonzept']]],
 'dd005a3a5dc1a3fe8110c8d059292bc19a7c091fdaed9f57cec1e6a165ebe2d5': ['Frickenhausen',
                                                                      [['Freie Wähler', '1', 4, 'Klausurtagung'],
                                                                       ['Freie Wähler', '2', 5, 'Wirtschaftsförderung'],
                                                                       ['Freie Wähler', '3', 6, 'Jahresabschlüsse'],
                                                                       ['Freie Wähler',
                                                                        '4',
                                                                        7,
                                                                        'Personalkosten strategisch steuern'],
                                                                       ['Freie Wähler', '5', 8, 'Schuldenabbau'],
                                                                       ['Freie Wähler', '6', 9, 'Baumpflanzung'],
                                                                       ['Freie Wähler', '7', 10, 'Tälesbahn'],
                                                                       ['CDU', '8', 11, 'Doppelhaushalt'],
                                                                       ['SPD', '9', 12, 'Haushaltsoptimierung'],
                                                                       ['SPD', '10', 13, 'Klausurtagung'],
                                                                       ['SPD', '11', 14, 'Schusterfiguren'],
                                                                       ['SPD', '12', 15, 'Vereinsförderung']]],
 'e5cde962fabfb63d7dc2d645d48153a5c95e29ea2327ce3d9b3161de27f7fe9d': ['Filderstadt',
                                                                      [['Freie Wähler',
                                                                        '1',
                                                                        1,
                                                                        'Personalplanung und Personalkostendeckel'],
                                                                       ['Freie Wähler', '2', 2, 'Neuordnung der Verwaltung'],
                                                                       ['Freie Wähler', '3', 3, 'Aufgabenkritik'],
                                                                       ['Freie Wähler', '4', 3, 'Ziele und Kennzahlen'],
                                                                       ['Freie Wähler', '5', 4, 'Gremienstruktur'],
                                                                       ['Freie Wähler', '6', 4, 'Transparente Erwartungen'],
                                                                       ['Freie Wähler', '7', 5, 'Ermächtigungsübertragungen'],
                                                                       ['Freie Wähler', '8', 5, 'Standards überprüfen'],
                                                                       ['Freie Wähler', '9', 6, 'Grundstücke und Immobilien'],
                                                                       ['Freie Wähler', '10', 6, 'Verwaltungsgebäude'],
                                                                       ['Freie Wähler', '11', 6, 'Blaulichtorganisationen'],
                                                                       ['Freie Wähler', '12', 7, 'Sportinfrastruktur'],
                                                                       ['CDU', '1', 8, 'Personalbudget'],
                                                                       ['CDU', '2', 9, 'Verwaltungsstruktur'],
                                                                       ['CDU',
                                                                        '3',
                                                                        10,
                                                                        'Strategische Bewertung von Personalentscheidungen'],
                                                                       ['CDU', '4', 10, 'Standards in 26 Strukturdimensionen'],
                                                                       ['Grüne', '1', 11, 'Gender Budgeting'],
                                                                       ['Grüne', '2', 12, 'Einwegverpackungssteuer'],
                                                                       ['Grüne', '3', 13, 'Zuschuss FILharmonie'],
                                                                       ['Grüne', '4', 13, 'Biodiversitätsstrategie'],
                                                                       ['Grüne', '5', 14, 'Serielle energetische Sanierung'],
                                                                       ['Grüne', '6', 15, 'Serielles Bauen'],
                                                                       ['SPD', '1.1', 16, 'Bezahlbarer Wohnraum'],
                                                                       ['SPD', '1.2', 17, 'Finanzierung des Wohnungsbaus'],
                                                                       ['SPD', '1.3', 17, 'Flächennutzungsplan'],
                                                                       ['SPD', '2', 18, 'Mobilität am Bahnhof'],
                                                                       ['SPD', '3.1', 18, 'S-Bahnhof Sielmingen'],
                                                                       ['SPD', '3.2', 18, 'Standort für Recyclingbetrieb'],
                                                                       ['SPD', '4.1', 19, 'Kinderhaus Sielmingen'],
                                                                       ['SPD', '4.2', 19, 'Ganztagesgrundschulen'],
                                                                       ['SPD', '4.3.1', 19, 'Hallenbad Bernhausen'],
                                                                       ['SPD', '4.3.2', 20, 'Sportstätten modernisieren'],
                                                                       ['SPD', '4.4', 20, 'Kelter Bonlanden'],
                                                                       ['SPD', '5', 20, 'Klimaschutz'],
                                                                       ['SPD', '6.1', 21, 'Verwaltungsprozesse'],
                                                                       ['SPD', '6.2', 21, 'Einsparungen über kommunale Verbände'],
                                                                       ['SPD', '6.3', 21, 'Ausschüsse reduzieren'],
                                                                       ['SPD', '6.4', 22, 'Mobilitätshub'],
                                                                       ['SPD', '6.5', 22, 'Finanzierung laufender Aufgaben'],
                                                                       ['SPD', '6.6', 22, 'Sondermittel des Bundes'],
                                                                       ['FDP', '1', 23, 'Gremien zusammenlegen'],
                                                                       ['FDP', '2', 24, 'Förderrichtlinien'],
                                                                       ['FDP', '3', 25, 'Grundstücksvergabe'],
                                                                       ['FDP', '4', 26, 'Analyse der Schwimmbäder'],
                                                                       ['FDP', '5', 27, 'Bürgerhaushalt']]]}
PILOT_CITIES = {entry[0] for entry in PILOT.values()}

def scan_collection(city, text):
    # For unverified editions expose only page, number, fixed group names and type.
    if city not in PILOT_CITIES or not re.search(r'(?i)haushalt|fraktion',text):return []
    names={'CDU','SPD','Grüne','Freie Wähler','CDU-Wahlgemeinschaft','ULP','Bürgerliste Plochingen','OGL','FDP'}
    active=''
    found={}
    for page,body in enumerate(text.split('\f'),1):
        for line in body.splitlines():
            line=line.strip()
            if city=='Aichwald':
                m=re.match(r'^(\d+\.\d+)\s+Antrag[ –-]+(.+)$',line)
                if m:active=m[2]
            elif city=='Plochingen':
                group=re.sub(r'\s*[–-]\s*Fraktion$','',line)
                if group in names:active=group
                m=re.match(r'^Antrag\s+(\d+[ab]?)\b',line)
            elif city=='Frickenhausen':
                if re.match('^Anträge .*Fraktion',line):
                    active=line.split('Fraktion ')[-1].rstrip(':')
                m=re.match(r'^Antrag\s+(\d+)\s*[-–]',line)
            else:
                m=None
                # Text extraction without layout may split columns across lines.
                if line in names or line=='Die Grünen':active=line.replace('Die Grünen','Grüne')
                row=re.match(r'^(CDU|SPD|FDP|Die Grünen|Freie Wähler)\s+(\d+(?:\.\d+)*)\b',line)
                if row:
                    active=row[1].replace('Die Grünen','Grüne')
                    m=re.match(r'(.*)',row[2])
                elif active and re.fullmatch(r'\d+(?:\.\d+)*',line):
                    m=re.match(r'(.*)',line)
            if not m or len(m[1])>9:continue
            party=active if active in names else 'offen'
            found.setdefault((party,m[1]),[party,m[1],page])
    return list(found.values())[:250]

def collect(city,sha,url,text,pages,output):
    if city not in PILOT_CITIES:return
    plan=PILOT.get(sha)
    if not plan:
        markers=scan_collection(city,text)
        if len(markers)>=3:
            output['review'].append(dict(city=city,url=url,markers=markers))
        return
    if city!=plan[0] or max(row[2] for row in plan[1])>pages:return
    # Hash lookup also works on the reduced cache, where full text no longer exists.
    output['sources'].append(dict(city=city,url=url,rows=plan[1],year=2026,
        filed={'Aichwald':2026,'Filderstadt':2025}.get(city),
        budget='2026/27' if city in ('Plochingen','Filderstadt') else '2026'))

def build(source,out,private=False):
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 rows=rows_of(source);links=catalog(rows)
 if not rows or not links:raise ValueError('Keine Quellen')
 status=defaultdict(Counter)
 for r in rows:status[r[0]]['rows']+=1
 groups=defaultdict(set);allrows=defaultdict(set)
 ids={};entries=[];inv=defaultdict(lambda:array('I'))
 pilot={'sources':[],'review':[]};pages=0;void=0;ocr_count=0
 banned=set(Path(__file__).with_name('exclude.txt').read_text().splitlines()) if Path(__file__).with_name('exclude.txt').exists() else set()
 for u,(label,refs) in links.items():
  c=rows[min(refs)][0]
  if u in banned or any(rows[j][5] in banned for j in refs):continue
  sc=status[c];sc['urls']+=1;allrows[c].update(refs)
  if not fetch.path(u).exists():
   sc['missing']+=1;continue
  sha,text,*extra=json.loads(fetch.read(u))
  if sha in banned:continue
  if sha in ids:
   i=ids[sha]
   if i is None:sc['empty']+=1;continue
   entries[i][0].update(refs);groups[c].add(i);sc['duplicates']+=1;continue
  i=len(entries)
  parts=[normalize(t) for t in text.rstrip('\f').split('\f')]
  if not any(re.search('[a-zA-ZäöüÄÖÜß]{3}',s) for s in parts):
   ids[sha]=None;sc['empty']+=1;continue
  if extra:ocr_count+=1
  ids[sha]=i;groups[c].add(i)
  snippet=''
  entries.append([set(refs),category(label)+(" · OCR" if extra else ""),u,len(parts),snippet])
  collect(c,sha,u,text,len(parts),pilot)
  pages+=len(parts)
  for n,s in enumerate(parts):
   if len(s)<50:void+=1
   for word in set(re.findall('[a-zäöüß0-9]+',s.lower().replace('ß','ss'))):
    if word in allowed:inv[word].append((i<<16)+n+1)
 if not entries:raise RuntimeError('Kein lesbares Dokument')
 # Group by frequency so related rare terms require few requests. Only the files for matching word forms are fetched.
 blocks=[];buf=[];words=[];size=0;bounds=[]
 for word in sorted(inv,key=lambda w:(len(inv[w]).bit_length(),w)):
  a=inv[word];words.append(word)
  buf.append(list(a));size+=len(a)+2
  if size>=95000:
   blocks.append(write(out,'hits',buf));bounds.append(len(words));buf=[];size=0
 if buf:blocks.append(write(out,'hits',buf));bounds.append(len(words))
 covered=defaultdict(set)
 for doc in entries:
  doc[0]=sorted(doc[0])
  for i in doc[0]:covered[rows[i][0]].add(i)
 for city,sc in status.items():
  sc.update(dict(covered=len(covered[city]),linked=len(allrows[city]),docs=len(groups[city])))
 info=dict(version=1,year=2026,stamp=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes'),cities=status,docs=len(entries),ocr=ocr_count,pages=pages,sparse=void,covered=sum(map(len,covered.values())),rows=len(rows),urls=sum(sc['urls'] for sc in status.values()),vocabulary=write(out,'terms',words),blocks=blocks,bounds=bounds,records=write(out,'records',[[r[:6] for r in rows],entries]))
 info['pilot']=pilot
 print('Pilotquellen',len(pilot['sources']),'Prüfkandidaten',len(pilot['review']))
 tmp=out/'status.tmp';tmp.write_bytes(encode(info));tmp.replace(out/'status.json')
 print({k:v for k,v in info.items() if isinstance(v,int)},len(words),'Wörter',len(blocks),'Blöcke',flush=True)
if __name__=='__main__':build(sys.argv[1],sys.argv[2],'--private' in sys.argv)
