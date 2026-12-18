"""Public municipal plan documents. Only persist validated aggregate rows."""
import time, base64, concurrent.futures, gzip, hashlib, json, os, re, subprocess, sys, tempfile
from pathlib import Path
import module_store
from urllib.parse import urljoin, urlsplit, unquote, quote
from lxml import html
from radar_sync import ROOT,read_plan
YEARS=range(2022,2027)
def literal(name):
 return json.loads((ROOT/'budget.js').read_text().split(' const '+name+'=')[1].splitlines()[0])
towns=[t for t,*_ in literal('directory')]
sites=dict(zip(towns,('aichwald altbach altdorf-es altenriet bempflingen beuren bissingen-teck denkendorf erkenbrechtsweiler esslingen filderstadt frickenhausen grossbettlingen holzmaden koengen kohlberg leinfelden-echterdingen lenningen lichtenwald neckartailfingen neckartenzlingen neidlingen neuffen neuhausen-fildern nuertingen oberboihingen gemeinde-ohmden owen plochingen schlaitdorf unterensingen weilheim-teck wernau').split(),strict=True))
excluded=(ROOT/'exclude.txt').read_text()
def safe(u):
 p=urlsplit(u)
 return p.scheme=='https' and p.hostname and (p.hostname.endswith('.de') or p.hostname=='filderstadt.gremien.info') and not p.username and not p.port and not re.search(r"""[\s"'<>]""",u) and u not in excluded
def get(u,pdf=False):
 if not safe(u):return b''
 r=subprocess.run(['curl','-fsSL','--proto','=https','--max-redirs','4','--max-time','40' if pdf else '10','--max-filesize','95000000' if pdf else '4000000',u],capture_output=True)
 return r.stdout if not r.returncode else b''
def website(city):
 domain=sites[city]+'.de'
 home='https://www.'+domain+'/'
 todo=[home,home+'sitemap.xml']
 seen=set();docs={}
 for _ in range(9):
  if not todo:break
  u=todo.pop(0)
  if u in seen:continue
  seen.add(u)
  raw=get(u)
  if not raw:continue
  tree=html.fromstring(raw)
  for a in tree.xpath('//a[@href]|//loc'):
   label=' '.join(a.text_content().split())
   link=urljoin(u,a.get('href',label)).split('#')[0]
   if not safe(link) or link in seen:continue
   host=urlsplit(link).hostname
   if host!=domain and not host.endswith('.'+domain) and host!='daten2.verwaltungsportal.de':continue
   desc=unquote(link)+' '+label
   if not re.search('formulare-satzungen|haushalt|finanzen|finanzverwaltung|kaemmerei|kämmerei|doppelhaushalt',desc,re.I):continue
   if re.search(r'\.pdf\b|download|/get/documents',link,re.I):
    if re.search('202[2-6]|haushaltsplan',desc,re.I) and not re.search('nachtrag|rede|jahresabschluss|wirtschaftsplan des|verband',desc,re.I):docs[link]=label[:180]
   elif link not in todo and len(link)<400:
    if 'haushalt' in link.lower():todo.insert(0,link)
    else:todo.append(link)
 return docs
def websites():
 def run(c):
  try:return website(c)
  except Exception as e:
   print(c,type(e).__name__,flush=True);return {}
 with concurrent.futures.ThreadPoolExecutor(5) as pool:return dict(zip(towns,pool.map(run,towns)))

def indexes(tmp,public,ft):
 from archive15 import aad,AESGCM
 for m in json.loads((tmp/'archives15.json').read_text()):
  y=m['year']
  b=(public/('archiv-'+m['digest']+'.bin')).read_bytes()
  raw=AESGCM(base64.b64decode(m['key'])).decrypt(b[:12],b[12:],aad(y))
  n=int.from_bytes(raw[:4],'big')+4
  meta=json.loads(raw[4:n]);a,z=meta['offsets'][meta['records']]
  yield y,json.loads(gzip.decompress(raw[n+a:n+z]))
 meta=json.loads((ft/'status.json').read_text())
 yield meta['year'],json.loads(gzip.decompress((ft/meta['records']).read_bytes()))

EXTRA={'Filderstadt': ['https://filderstadt.gremien.info/api.php?document_type_id=14&document_relation_id=ni_2025-1-278%7Czt_0%7C1%7C20251124190729-0_zt_0_1.pdf&agenda_item_attachment_id=ni_2025-1-278%7Czt_0%7C1%7C20251124190729-0_zt_0_1.pdf&id=69&json=1&platform=web&system=ris', 'https://filderstadt.gremien.info/api.php?document_type_id=14&document_relation_id=ni_2023-1-253%7Czt_0%7C1%7C20231024093312-2_zt_0_1.pdf&agenda_item_attachment_id=ni_2023-1-253%7Czt_0%7C1%7C20231024093312-2_zt_0_1.pdf&id=69&json=1&platform=web&system=ris'], 'Leinfelden-Echterdingen': ['https://www.leinfelden-echterdingen.sitzung-online.de/wicket/resource/org.apache.wicket.Application/doc103585.pdf'], 'Kohlberg': ['https://www.kohlberg.de/fileadmin/Dateien/Webseite/Dateien/Formulare_und_Satzungen/Satzungen/ab_2026/26-03-16-Haushaltsplan_2026_-_Gemeinde_Kohlberg-r.pdf'], 'Köngen': ['https://www.koengen.de/fileadmin/Dateien/Website/Dateien/Haushaltsplan_und_Satzungen/Haushaltsplan_2025.pdf']}

def sources(web,archives):
 candidates={}
 def include(city,u,title,origin):
  if not safe(u) or city not in sites:return
  name=unquote(urlsplit(u).path.split('/')[-1])+' '+title
  if re.search('nachtrag|verband|haushaltsrede|präsentation|faltblatt|jahresabschluss|rechnungsabschluss|haushaltsantr|zwischenbericht|haushaltsbericht|haushaltsrest',name,re.I):return
  if origin=='Web' and re.search(r'20[012]\d',name) and not re.search('202[2-6]',name):return
  if origin=='Web' and re.search('stellungnahme|ferienkalender|beteiligungsbericht|antrag|jahresrechnung|rechenschaftsbericht|präsentation',name,re.I):return
  candidates.setdefault(u,(city,origin,title))
 for c,docs in EXTRA.items():
  for u in docs:include(c,u,'','RIS')
 for city,docs in web.items():
  for u,label in docs.items():include(city,u,label,'Web')
 for y,(refs,docs) in archives:
  print(y,len(docs),'Archivdokumente geprüft',flush=True)
  for ids,kind,u,pages,_ in docs:
   if pages<35:continue
   for i in ids:
    city,_,_,title=refs[i][:4]
    if pages>=90 or re.search('haushalt|finanzplan',title,re.I):include(city,u,title,'RIS')
 return candidates

def download(u,folder):
 path=folder/hashlib.sha256(u.encode()).hexdigest()
 if not path.exists():
  raw=get(u,True)
  if not raw.startswith(b'%PDF'):return
  path.write_bytes(raw)
 txt=path.with_suffix('.txt')
 if not txt.exists():
  subprocess.run(['pdftotext','-layout',path,txt],timeout=70,capture_output=True,check=True)
 return txt

TOPICS=literal('topics')
def extract(city,text):
 # Header must identify a municipal budget. Years come from the column headers.
 pages=text.split('\f')
 cover=' '.join(' '.join(pages[:3]).split())
 if re.search('Nachtragshaushalt|Zweckverband|Gemeindeverwaltungsverband|Abwasserverband|Jahresrechnung für',cover[:350],re.I):return {}
 if not re.search('Haushalts(plan|satzung)',cover,re.I):return {}
 base=city.split()[0].lower()
 if base not in ' '.join(pages[:18]).lower():return {}
 raw=re.search(r'(?:Haushaltsplan|Haushaltssatzung|Haushaltsjahr|Planjahr).{0,95}?(202[2-7])',cover,re.I)
 if not raw:return {}
 year=int(raw[1])
 if city in ('Leinfelden-Echterdingen','Filderstadt'):
  if not re.search(fr'{year}\s*/\s*{year+1}',cover):return {}
  return special(city,text,year)
 if text.count('Nettoressourcenbedarf')<5:return {}
 seed=next((x for x in module_store.load('budget') if x['name']==city),{})
 profile=seed.get('id',1)
 if seed.get('scan'):profile=1
 head='\n'.join(x[:600] for x in pages if 'Teilergebnishaushalt' in x[:520])
 if re.search(r'\b\d\d\.\d\d\.0000\b',head):profile=10
 if 'Produktgruppe' in head and re.search(r'(?m)^\s*180\s+=',text):profile=31
 # Require both plan columns, never use Ergebnis or Finanzplanung.
 col=0 if re.search(r'Ansatz\s+Ansatz\s+Ergebnis',head) else 2
 result={}
 if city in ('Plochingen','Oberboihingen','Neckartenzlingen','Owen','Altdorf','Unterensingen'):result=special(city,text,year)
 for cols in dict.fromkeys([seed.get('cols',6),6,3,4,7]):
  d=dict(id=profile,column=col,cols=cols)
  for prior in (False,True):
   target=year-int(prior)
   if target not in YEARS:continue
   try:plan=read_plan(d,text,prior,year)
   except ValueError:continue
   vals={}
   for k,(v,_,p,_) in plan['values'].items():
    page=pages[p-1]
    if k not in TOPICS or v>plan['total'] or 'Schlüsselprodukt' in page[:550] or 'Kostenstelle' in page[:410]:continue
    if not re.search(r'Ansatz\s+Ansatz',page[:1800]):continue
    if col==2 and not re.search(r'Ergebnis\s+Ansatz\s+Ansatz',page[:1800]):continue
    if not re.search(r'ordentliche\s+Aufwendungen',page,re.I):continue
    vals[k]=[v,p]
   if len(vals)>=5 and len(vals)>len(result.get(target,{})):result[target]=vals
 return result

def scan_text(path,n,scale):
 from PIL import Image
 import io,numpy as np
 raw=subprocess.check_output(['pdftoppm','-singlefile','-f',str(n),'-scale-to',str(scale),'-gray',path],timeout=18,stderr=subprocess.DEVNULL)
 im=Image.open(io.BytesIO(raw))
 a=np.asarray(im)
 # Suppress table rules and shade, preserve short minus signs.
 mask=np.where(a<140,0,255).astype('uint8')
 mask[(mask==0).mean(axis=1)>.55,:]=255
 mask[:,(mask==0).mean(axis=0)>.6]=255
 buf=io.BytesIO()
 Image.fromarray(mask).save(buf,format='PNG')
 return subprocess.run(['tesseract','stdin','stdout','--psm','6','-l','eng'],input=buf.getvalue(),capture_output=True,timeout=22,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode()

def special(city,text,year):
 # Tables with separate header lines for the provisional result and planned years.
 result={};seen=set()
 pages=text.split('\f')
 for n,page in enumerate(pages,1):
  source_page=n
  if city=='Unterensingen':
   if 'Beschreibung der Produktgruppe' not in page or 'Kostenstellen' not in page:continue
   prefix=page.split('Kostenstellen')[0]
   if not re.search(r'(?m)^\s*PB\d{2}\s',prefix):continue
   if 'Teilergebnishaushalt' not in page:continue
   page=prefix+page[page.index('Teilergebnishaushalt'):]
   if not re.search(r'(?m)^\s*19\s*=',page) and n<len(pages):
    continuation=pages[n]
    if 'Teilergebnishaushalt' not in continuation[:240] or re.search(r'(?m)^\s*(?:PB\d{2}|11\s*=|\d{4}\s+[A-Za-z])',continuation):continue
    page+='\n'+continuation
    source_page=n+1
  h=' '.join(page[:1450].split())
  if city=='Filderstadt' and re.search(r'(?m)^\s*\d{4}[-.]\d',page[:520]):continue
  if 'Teilergebnishaushalt' not in h or re.search('Kostenstelle|Schlüsselprodukt',h):continue
  ids=set(re.findall(r'(?m)^\s*(\d{4})\s+[A-Za-zÄÜÖ]',page[:440]))&TOPICS.keys()
  if len(ids)!=1 or re.search(r'(?m)^\s*\d{5,}',page[:520]):continue
  k=ids.pop()
  start=1
  if city=='Filderstadt' and f'Ansatz Ansatz Ansatz {year-1} {year} {year+1}' in h:
   cols=3;start=0;years=[year-1,year,year+1]
  elif city=='Leinfelden-Echterdingen' and 'Ergebnis Ansatz Ansatz Ansatz' in h and f'{year-2} {year-1} {year} {year+1}' in h:
   cols=7;years=[year-1,year,year+1]
  elif city=='Plochingen' and 'Doppelhaushalt' in h and f'Ansatz Ansatz Ansatz Ergebnis {year-1} {year} {year+1}' in h:
   cols=4;years=[year-1,year,year+1]
  elif city=='Oberboihingen' and f'vorl. Ansatz Ansatz Finanzplanung Ergebnis {year-1} {year}' in h:
   cols=6;years=[year-1,year]
  elif city in ('Owen','Neckartenzlingen','Altdorf','Unterensingen') and 'Ergebnis Ansatz Ansatz' in h and f'{year-2} {year-1} {year} {year+1}' in h:
   cols=6;years=[year-1,year]
  else:continue
  if k in seen:
   for vs in result.values():vs.pop(k,None)
   continue
  seen.add(k)
  def row(code):
   lines=re.findall(r'(?m)^\s*'+str(code)+r'\s*=([^\n]+)',page)
   if len(lines)!=1:return []
   return re.findall(r'(?<!\S)-?\d[\d.]*(?:,\d+)?-?(?=\s|$)',lines[0])
  rows=[row(code) for code in (11,19,20)]
  if any(len(line)!=cols for line in rows):continue
  for i,t in enumerate(years,start):
   if t not in YEARS:continue
   cells=[r[i] for r in rows]
   if not all(re.fullmatch(r'-?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,00)?-?',a) for a in cells):continue
   e,a,r=[int(v.strip('-').replace('.','').split(',')[0])*(-1 if '-' in v else 1) for v in cells]
   if a<=0<=e and e+a==r:result.setdefault(t,{})[k]=[-a,source_page]
 return {y:v for y,v in result.items() if len(v)>=5}

# The verified page mapping applies only to this scan, including the two
# separately printed products for 3650. Each subtotal was visually checked.
KOE_DIGEST='154dc50ced32b5c4b695e3f1400b4f536bc4b70c741dbd2fec987e4d09999b6e'
KOE_ROWS={'1122':[(75,585100,625700)],'1126':[(80,338600,313200)],
 '3160':[(84,196200,196200)],'1260':[(111,539000,535900)],
 '3650':[(162,47600,45500),(166,6226300,6794300)],
 '2720':[(182,281300,331600)],'5410':[(252,1129300,1150900)]}

def koengen(path):
 # Confirm row 190 in a fresh OCR pass. An incomplete group is never added.
 verified={}
 for k,parts in KOE_ROWS.items():
  for page,prior,plan in parts:
   for scale in (2700,2300,3000):
    text=scan_text(path,page,scale)
    lines=[line for line in text.splitlines() if re.match(r'^\W*190\D',line)]
    if len(lines)!=1:continue
    nums=re.findall(r'\d{1,3}(?:[.,]\d{3})+|\d+',lines[0])
    clean=[int(re.sub(r'\D','',v)) for v in nums]
    if any([prior,plan]==clean[i:i+2] for i in range(1,len(clean)-1)):
     verified[page]=True
     break
 return {y:{k:[sum(part[j] for part in parts),parts[0][0]]
            for k,parts in KOE_ROWS.items() if all(part[0] in verified for part in parts)}
         for j,y in enumerate((2024,2025),1)}

def ocr_values(path,city,seed):
 if city=='Köngen' and hashlib.sha256(path.read_bytes()).hexdigest()==KOE_DIGEST:
  return koengen(path)
 # Two readings, checked against the already reviewed plan and its product page.
 if not seed.get('scan') or hashlib.sha256(path.read_bytes()).hexdigest()!=seed['scan']:return {}
 def read(k,v,scale):
  s=scan_text(path,v[2],scale)
  if k not in s[:420] or '2025' not in s[:800] or '2026' not in s[:800]:return
  vals=[]
  for code in [11,19,20]:
   lines=[l for l in s.splitlines() if re.match(r'^\W*'+str(code)+r'\D',l) and 'ordentlich' in l]
   if len(lines)!=1:return
   nums=re.findall(r'\b\d{1,3}(?:[.,]\d{3})+\b|\b\d+\b',lines[0])[1:]
   if len(nums)!=6:return
   vals.append([int(re.sub('[.,]','',x)) for x in nums])
  e,a,r=vals
  if [a[2],e[2]]!=v[:2] or abs(e[2]-a[2])!=r[2] or abs(e[1]-a[1])!=r[1]:return
  return a[1]
 values={}
 for k,v in seed['values'].items():
  a=read(k,v,2500)
  if a is not None and read(k,v,2800)==a:values[k]=[a,v[2]]
 return {2025:values} if values else {}

def baseline(d,y):
 if y==2026:return {k:v[0] for k,v in d.get('values',{}).items()}
 if y==2025:return {k:v[0] for k,v in d.get('both',{}).items()}
 return {k:v[0] for k,v in d.get('year'+str(y)[2:],{}).get('values',{}).items()}

def process(candidates,folder,dest,local=False):
 seeds={d['name']:d for d in module_store.load('budget')}
 old=module_store.load('budget_history') if dest is None else (json.loads(dest.read_text()) if dest.exists() else {})
 cache=folder.parent/'budget-checked.json'
 today=int(time.time()//86400)
 checked=json.loads(cache.read_text()) if not local and cache.exists() else {}
 def parse(u):
  digest=hashlib.sha256(u.encode()).hexdigest()
  if not local and today-checked.get(digest,0)<14:return
  city,origin,title=candidates[u]
  try:
   if local:
    txt=folder/(hashlib.sha256(u.encode()).hexdigest()+'.txt')
    if not txt.exists():return
   else:txt=download(u,folder)
   if not txt:return
   text=txt.read_text()
   if not local:
    txt.unlink()
    checked[digest]=today
   if text.count('\f')<35:return
   seed=seeds.get(city,{})
   scan=len(text.strip())<8000
   if scan:
    vals=ocr_values(txt.with_suffix(''),city,seed)
   else:vals=extract(city,text)
   if not vals:return
   draft=bool(re.search('entwurf|einbringung',text[:900]+' '+title,re.I))
   label='Scan' if scan else 'Entwurf / Einbringung' if draft else 'Planunterlage'
   return (draft,origin!='Web',u,city,label,vals)
  except Exception as e:
   print(city,type(e).__name__,flush=True)
  finally:
   if not local:
    path=folder/hashlib.sha256(u.encode()).hexdigest()
    path.unlink(missing_ok=True)
    path.with_suffix('.txt').unlink(missing_ok=True)
 with concurrent.futures.ThreadPoolExecutor(4) as pool:
  parsed=sorted(x for x in pool.map(parse,candidates) if x)
 # Keep reviewed figures. Never replace a value on the basis of an ambiguous source.
 existing={(c,y,k):v for c,d in seeds.items() for y in YEARS for k,v in baseline(d,y).items()}
 output={}
 for city in towns:
  for doc in old.get(city,[]):
   if safe(doc['url']) or (not doc['url'] and re.fullmatch('[a-f0-9]{64}',doc.get('digest',''))):
    output.setdefault(city,[]).append(doc)
    for k,(v,p) in doc['values'].items():existing.setdefault((city,doc['year'],k),v)
 conflicts=set()
 for draft,_,url,city,label,years in parsed:
  for y,vals in years.items():
   add={}
   for k,(v,p) in vals.items():
    key=(city,y,k)
    if key in existing:
     if v!=existing[key]:conflicts.add(key)
     continue
    existing[key]=v
    add[k]=[v,p]
   if add:output.setdefault(city,[]).append(dict(year=y,url=url,label=label,values=add))
 # Filderstadt: the later double budget reports the previous year's appropriation.
 # Preserve the older draft separately where the numbers differ.
 if 'Filderstadt' in output:
  docs=output['Filderstadt']
  newer,older=EXTRA['Filderstadt']
  for draft,_,url,city,label,years in parsed:
   if url!=newer or city!='Filderstadt' or 2025 not in years:continue
   previous=next((d for d in docs if d['year']==2025 and d['url']==older),None)
   if not previous:continue
   current=next((d for d in docs if d['year']==2025 and d['url']==newer),None)
   if not current:
    current=dict(year=2025,url=newer,label=label,values={})
    docs.append(current)
   for k,v in years[2025].items():
    if k not in previous['values']:continue
    old_value=previous['values'].pop(k)
    current['values'][k]=v
    if old_value[0]!=v[0]:
     current.setdefault('alternate',dict(url=older,values={}))['values'][k]=old_value
   if not previous['values']:docs.remove(previous)
   if not current['values']:docs.remove(current)
 print(len(parsed),'Planquellen, abweichende Werte zur Prüfung:',len(conflicts))
 if conflicts:print('Abweichungen (Kommune, Jahr, Produktgruppe)',sorted(conflicts))
 if not local:
  cache.write_text(json.dumps({k:v for k,v in checked.items() if today-v<14}))
 for y in YEARS:
  print(y,len({c for c,t,k in existing if t==y}),'Kommunen',sum(t==y for c,t,k in existing),'Werte')
 if dest is None:
  module_store.write({'budget_history':output})
  return
 tmp=dest.with_suffix('.new')
 tmp.write_text(json.dumps(output,ensure_ascii=False,separators=(',',':'),sort_keys=True))
 tmp.replace(dest)

if __name__=='__main__':
 tmp=Path(os.environ['RUNNER_TEMP'])
 with tempfile.TemporaryDirectory(dir=tmp) as work:
  process(sources(websites(),indexes(tmp,Path('public'),tmp/'ft')),Path(work),None)
