"""Public aggregate data only. Keep the last accepted snapshot per town on failure."""
import module_store
import re,json,os,subprocess,tempfile,datetime,collections,concurrent.futures,time
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from lxml import html
ROOT=Path(__file__).resolve().parent
TODAY=datetime.date.today().strftime('%d.%m.%Y')
def require(test,reason):
 if not test:raise ValueError(reason)
def read_plan(d,txt,prior=False,year=2026):
 ps=txt.split('\f');j=d['id'];dotted=j in (10,18,24,27,33,40)
 require(j not in {0,5,9,11,17,19,30,34,37,41,43},'Quelle ausgeschlossen')
 for p,x in enumerate(ps[:65],1):
  m=re.search(r'Gesamtbetrag der ordentlichen Auf(?:w|,ru)endungen von\s*-?\s*([\d.]+)',x,re.I)
  if m and str(year) in x:
   total=int(m[1].replace('.',''));break
 else:raise ValueError('Satzung')
 prev=d.get('total',total)
 require(0.65*prev<total<1.35*prev,'Gesamtsumme')
 found=collections.defaultdict(list)
 for i,x in enumerate(ps):
  h=x[:520]
  if dotted:
   if 'Teilergebnishaushalt' not in h:continue
   m=re.search(r'\b(\d{2})\.(\d{2})\.(\d{4})\b',h)
   if not m:continue
   n=m[1]+m[2]
   if m[3]!='0000' or 'Kostenstelle' in h:found[n].append(None);continue
  elif j in (7,31):
   m=re.search(r'Teilergebnishaushalt\s+Produktgruppe\s+(\d{4})\b',h)
   if not m:continue
   n=m[1]
  else:
   m=re.search(r'(?m)^\s*((?!202[0-9])\d{4})\s+[A-Za-zÄÖÜ]',h[:430])
   if not m or re.search(r'(?m)^\s*\d{5,}',h[:450]) or 'Kostenstellen' in h:continue
   n=m[1]
  if not n.startswith(('11','12','21','25','26','27','28','29','31','36','41','42','51','52','53','54','55','56','57','61')):continue
  if 'Nettoressourcenbedarf' not in x and i+1<len(ps):
   y=ps[i+1]
   if 'Anteilige ordentliche Erträge' not in y and 'Summe ordentliche Erträge' not in y and 'Nettoressourcenbedarf' in y and not re.search(r'(?m)^\s*\d{4}\s+[A-Za-z]',y[:400]):x+='\n'+y
  years=['2026','2025','2024'] if d['column']==0 else ['2025','2026','2027'] if d['column']==1 else ['2024','2025','2026']
  years=[str(int(y)+year-2026) for y in years]
  if not re.search(r'\s+'.join(years),x):continue
  if prior and x.count('Ansatz')<2:continue
  def val(code):
   lines=[l for l in x.splitlines() if re.match(r'^\s*'+str(code)+r'\s+'+(r'' if j==7 else '='),l)]
   require(len(lines)==1,'Zeile')
   l=lines[0].strip()[len(str(code)):] if j==7 else lines[0].split('=',1)[1]
   if dotted:l=re.sub(r'-\s+(?=\d)','-',l)
   nums=re.findall(r'(?<!\S)-?\d[\d.]*(?:,\d+)?-?(?=\s|$)',l)
   if dotted:nums=nums[-d['cols']:]
   require(len(nums)==d['cols'],'Spalten')
   a=nums[1 if prior else d['column']]
   require(re.fullmatch(r'-?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,00)?-?',a),'Format')
   return int(a.strip('-').replace('.','').split(',')[0])*(-1 if '-' in a else 1)
  try:
   e,a,r,b=map(val,[100,180,190,340] if j==31 else [110,190,200,250] if j==7 else [11,19,20,29 if j==16 else 25])
   if j in (7,31):e,r=-e,-r
   elif dotted:b=-b
   else:a,b=-a,-b
   require(abs(e-a-r)<=1 and 0<=a and (prior or a<=total) and 0<=e,'Saldo')
   found[n].append([a,e,i+1,b])
  except ValueError:continue
 values={n:vv[0] for n,vv in found.items() if len(vv)==1 and vv[0] and n[2:]!='00'}
 return dict(d,values=values,total=total,page=p,stamp=TODAY)

def budget(d,txt):
 new=read_plan(d,txt)
 require(set(d['values'])<=set(new['values']),'Produktabdeckung')
 topics=json.loads((ROOT/'budget.js').read_text().split(' const topics=',1)[1].splitlines()[0])
 require(set(new['values'])<=set(topics),'Neue Produktgruppe')
 old=read_plan(d,txt,True)['values']
 new['both']={k:[old[k][0],v[0],v[2]] for k,v in new['values'].items() if k in old and old[k][2]==v[2]}
 require(set(d.get('both',{}))<=set(new['both']),'Vorjahresabdeckung')
 return new
def fetch(u,pdf=False):
 args=['curl','-fsSL','--retry','1','--retry-delay','2','--proto','=https','--max-redirs','4','--max-time','65' if pdf else '18','--max-filesize','90000000' if pdf else '4000000',u]
 raw=subprocess.check_output(args,stderr=subprocess.DEVNULL)
 if not pdf:return html.fromstring(raw.decode('utf8','replace'))
 require(raw.startswith(b'%PDF'),'PDF')
 layout=subprocess.check_output(['pdftotext','-layout','-','-'],input=raw,timeout=60,stderr=subprocess.DEVNULL).decode()
 # Watermark fragments can interrupt the Neuhausen statutes in layout mode.
 if urlsplit(u).hostname=='neuhausen-fildern.ris-portal.de':
  pages=layout.split(chr(12))
  if len(pages)>4:
   statute=subprocess.check_output(['pdftotext','-raw','-f','5','-l','5','-','-'],input=raw,timeout=30).decode()
   if 'Haushaltssatzung' in statute and 'Haushaltsjahr 2026' in statute and '1.2 Gesamtbetrag der ordentlichen Aufwendungen' in statute:
    pages[4]=statute.rstrip(chr(12))
    layout=chr(12).join(pages)
 return layout
def txt(a):return ' '.join(a.text_content().split())
def council(name,v,get=fetch):
 u=v['url']
 g=dict(v['g']);f=dict(v['f']);s=dict(v['s']);a=dict(v['a'])
 def table(link):
  return {txt(t[0]):int(txt(t[1])) for t in get(link).xpath('//tr[td]') if len(t)>=2 and txt(t[1]).isdigit()}
 if v['kind']=='ris':
  top=get(u)
  def groups(doc):
   out={}
   for h in doc.xpath('//h3'):
    m=re.search(r'Mitglieder:\s*(\d+)',txt(h.getparent()))
    out[txt(h)]=int(m[1]) if m else None
   return out
  g=groups(top)
  if v['fr']:f=groups(get(v['fr']))
  # Reviewed removal from the public directory, not evidence of dissolution.
  if (name=='Neckartenzlingen' and u=='https://neckartenzlingen.ris-portal.de/gremien'
      and v['g'].get('Jugendhausbeirat')==2 and len(g)==8
      and set(v['g'])==set(g)|{'Jugendhausbeirat'} and 'Jugendhausbeirat' not in txt(top)
      and 'Jugendhausbeirat' not in v['a']):
   v=dict(v,g={k:n for k,n in v['g'].items() if k!='Jugendhausbeirat'})
  require(set(g)==set(v['g']) and set(f)==set(v['f']),'Verzeichnis geändert')
  a={};s={}
  for h in top.xpath('//h3'):
   title=txt(h)
   if title!='Gemeinderat' and title not in v['a']:continue
   link=urljoin(u,h.getparent().xpath('.//a/@href')[0])
   require(urlsplit(link).hostname==urlsplit(u).hostname and urlsplit(link).scheme=='https','Domain')
   time.sleep(0.65)
   if (g[title] or 0)>20:link+="&_RisGremium_delta=50"
   t=get(link)
   count=len(t.xpath('//div[@class="list-group-item rp-result"]'))
   seats=dict(collections.Counter(txt(c) for c in t.xpath('//div[@class="entry-meta-infos"][.//span[contains(@class,"fa-chart-pie")]]/span[@class="entry-meta-info-value"]')))
   if not v['s'] and title=='Gemeinderat':continue
   require(count==g[title] and 0<sum(seats.values())<=count,'Mitgliederzahl '+title+' '+str(count)+' '+str(g[title]))
   if title=='Gemeinderat':s=seats
   else:a[title]=seats
 elif name=='Esslingen am Neckar':
  g=table(u);f=table(v['fr']);s=f.copy()
  for title in a:
   link=next(urljoin(u,t.xpath('.//a/@href')[0]) for t in get(u).xpath('//tr[td]') if txt(t[0])==title)
   require(urlsplit(link).hostname==urlsplit(u).hostname and urlsplit(link).scheme=='https','Domain')
   a[title]={m[1]:int(m[2]) for t in get(link).xpath('//th') if (m:=re.fullmatch(r'(.+) \((\d+)\)',txt(t))) and m[1] in f}
 elif name=='Aichwald':
  t=get('https://ris.aichwald.de/buergerinfo/kp0040.php?__kgrnr=1&')
  roles=[(txt(r[1]).split(' (')[0],txt(r[-1])) for r in t.xpath('//tr[td[contains(@class,"pename")]]') if len(r)>2 and txt(r[-1]) in ('Mitglied','Vorsitz')]
  s=dict(collections.Counter(n for n,role in roles if role=='Mitglied' and n));g['Gemeinderat']=len(roles)
  require(len(roles)==sum(s.values())+1,'Besetzung')
 elif '.gremien.info/' in u:
  import shutil
  from playwright.sync_api import sync_playwright
  with sync_playwright() as pw:
   browser=pw.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
   page=browser.new_page()
   page.goto(u,wait_until='domcontentloaded',timeout=30000)
   page.locator('a[href*="faction?"]').first.wait_for(state='attached',timeout=15000)
   page.wait_for_timeout(1500)
   t=html.fromstring(page.content())
   browser.close()
  g={};f={}
  for path,dest in [('committee',g),('faction',f)]:
   for c in t.xpath('//a[contains(@href,"'+path+'?")]'):
    m=re.match(r'(\d+)\s*Mitglied',txt(c.getparent())[len(txt(c)):].strip())
    dest[txt(c)]=int(m[1]) if m else None
 elif name in ("Altenriet","Schlaitdorf","Kohlberg","Lenningen"):
  clean=lambda x:re.sub(r"[^a-z0-9äöüß]","",x.lower())
  text=clean(txt(get(u)))
  require(all(clean(key) in text for key in [*g,*f]),"Verzeichnis geändert")
 else:return None
 # Only accept reviewed group labels. No personal names or raw HTML are persisted.
 for old,new in [(v['g'],g),(v['f'],f),(v['s'],s),(v['a'],a)]+[(v['a'][t],a[t]) for t in a]:
  require(set(old)==set(new),'Gruppen geändert')
  for key,val in new.items():
   require(old[key] is None or val is not None,'Fehlende Zahl')
   if type(val)==int:require(0<=val<300,'Bereich')
 require(not s or sum(s.values())<=g['Gemeinderat'],'Sitze')
 return dict(v,g=g,f=f,s=s,a=a,stamp=TODAY)

def plan_fingerprint(raw):
 # Neuhausen stamps each page with its retrieval time. Preserve all financial data.
 import hashlib
 text=subprocess.check_output(['pdftotext','-raw','-','-'],input=raw,timeout=60).decode()
 text=re.sub(r'geöffnet am [0-9]{2}\.[0-9]{2}\.[0-9]{4} um [0-9]{2}:[0-9]{2} Uhr','',text)
 require(len(text)>100000,'Unvollständiger Plan')
 return hashlib.sha256(' '.join(text.split()).encode()).hexdigest()

def refresh_plan(d):
 if not d.get('scan'):
  if d.get('verifiedPlanText'):
   raw=subprocess.check_output(['curl','-fsSL','--retry','1','--proto','=https','--max-redirs','4','--max-time','65','--max-filesize','90000000',d['url']])
   if plan_fingerprint(raw)==d['verifiedPlanText']:
    return dict(d,stamp=TODAY)
   d=dict(d)
   d.pop('verifiedPlanText')
  return budget(d,fetch(d['url'],True))
 import hashlib
 with tempfile.TemporaryFile() as f:
  subprocess.run(['curl','-fsSL','--proto','=https','--max-redirs','4','--max-time','240','--max-filesize','180000000',d['url']],stdout=f,check=True)
  f.seek(0)
  digest=hashlib.sha256()
  for block in iter(lambda:f.read(1048576),b''):digest.update(block)
  require(digest.hexdigest()==d['scan'],'Scan geändert, bitte Tabellen erneut prüfen')
 return d

def sync():
 log=[]
 def update(name,fn,old):
  try:
   result=fn()
   if result is None:return old
   result.pop('syncFailed',None)
   log.append(name+' ✓')
   return result
  except Exception as e:
   log.append(name+' – bisheriger Stand ('+(str(e) if type(e)==ValueError else type(e).__name__)+')')
   return dict(old,syncFailed=True)
 def plans(d):return update('Haushalt '+d['name'],lambda:refresh_plan(d),d)
 def mandates(pair):
  n,v=pair
  return n,update('Rat '+n,lambda:council(n,v),v) if v.get('kind') else v
 with concurrent.futures.ThreadPoolExecutor(4) as pool:
  changes={}
  for module,fn in [('budget',plans),('mandate',mandates)]:
   data=module_store.load(module)
   new=list(pool.map(fn,data)) if isinstance(data,list) else dict(pool.map(fn,data.items()))
   changes[module]=new
 module_store.write(changes)
 report='### RatsRadar 1.11 · Quellenprüfung '+TODAY+'\n\n'+'\n'.join('- '+x for x in sorted(log))+'\n'
 print(report)
 if os.getenv('GITHUB_STEP_SUMMARY'):
  with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:f.write(report)
if __name__=='__main__':sync()
