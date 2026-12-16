"""Public aggregate data only. Keep the last accepted snapshot per town on failure."""
import re,json,os,subprocess,tempfile,datetime,collections,concurrent.futures,time
from pathlib import Path
from urllib.parse import urljoin,urlsplit
from lxml import html
ROOT=Path(__file__).resolve().parent
TODAY=datetime.date.today().strftime('%d.%m.%Y')
def require(test,reason):
 if not test:raise ValueError(reason)
def budget(d,txt):
 ps=txt.split('\f')
 s=ps[d['page']-1]
 m=re.search(r'Gesamtbetrag der ordentlichen Aufwendungen von\s*-?\s*([\d.]+)',s,re.I)
 require(m and '2026' in s,'Satzung')
 total=int(m[1].replace('.',''))
 require(0.65*d['total']<total<1.35*d['total'],'Gesamtsumme')
 values={}
 for n,(old,_,i,_) in d['values'].items():
  x=ps[i-1]
  require(re.search(r'\b'+n+r'\b',x[:550]),n+' Produkt')
  if (d['id'],n) in [(15,'3650'),(15,'5530'),(15,'2810'),(15,'4241'),(28,'5530')] and 'Nettoressourcenbedarf' not in x and 'Anteilige ordentliche Erträge' not in ps[i]:x+='\n'+ps[i]
  order=['2026','2025','2024'] if d['column']==0 else ['2025','2026','2027'] if d['column']==1 else ['2024','2025','2026']
  require(re.search(r'\s+'.join(order),x),n+' Spalten')
  def val(label):
   if d['id']==16:
    label={'Anteilige ordentliche Aufwendungen':'19 = Anteilige','Anteiliges veranschlagtes ordentliches':'20 = Anteiliges','Nettoressourcenbedarf':'29 = Veranschlagter'}.get(label,label)
    lines=[' '.join(l.split()) for l in x.splitlines() if label.lower() in ' '.join(l.split()).lower()]
   else:
    lines=[l for l in x.splitlines() if label.lower() in l.lower()]
   require(len(lines)==1,n+' '+label)
   nums=re.findall(r'-?[0-9][0-9.]*(?:,\d+)?-?',lines[0])[1:]
   require(len(nums)==d['cols'],n+' '+label+' Spaltenzahl')
   a=nums[d['column']]
   require(re.fullmatch(r'-?(?:\d{1,3}(?:\.\d{3})*|\d+)(?:,00)?-?',a),n+' Format')
   return int(a.strip('-').replace('.','').split(',')[0])*(-1 if '-' in a else 1)*(-1 if d['id']==7 else 1)
  e=val('Anteilige ordentliche Erträge');a=-val('Anteilige ordentliche Aufwendungen');r=val('Anteiliges veranschlagtes ordentliches')
  b=-val('Nettoressourcenbedarf')
  require(abs(e-a-r)<=1 and 0<=a<=total and 0<=e<=total,n+' Saldo')
  values[n]=[a,e,i,b]
 return dict(d,values=values,total=total,stamp=TODAY)

def fetch(u,pdf=False):
 args=['curl','-fsSL','--proto','=https','--max-redirs','4','--max-time','65' if pdf else '18','--max-filesize','90000000' if pdf else '4000000',u]
 raw=subprocess.check_output(args,stderr=subprocess.DEVNULL)
 if not pdf:return html.fromstring(raw.decode('utf8','replace'))
 require(raw.startswith(b'%PDF'),'PDF')
 return subprocess.check_output(['pdftotext','-layout','-','-'],input=raw,timeout=60,stderr=subprocess.DEVNULL).decode()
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

def sync():
 log=[]
 def update(name,fn,old):
  try:
   result=fn()
   if result is None:return old
   log.append(name+' ✓')
   return result
  except Exception as e:
   log.append(name+' – bisheriger Stand ('+(str(e) if type(e)==ValueError else type(e).__name__)+')')
   return old
 def plans(d):return update('Haushalt '+d['name'],lambda:budget(d,fetch(d['url'],True)),d)
 def mandates(pair):
  n,v=pair
  return n,update('Rat '+n,lambda:council(n,v),v) if v.get('kind') else v
 with concurrent.futures.ThreadPoolExecutor(4) as pool:
  for file,fn in [('budget.json',plans),('mandate.json',mandates)]:
   p=ROOT/file;data=json.loads(p.read_text())
   new=list(pool.map(fn,data)) if isinstance(data,list) else dict(pool.map(fn,data.items()))
   if new!=data:p.write_text(json.dumps(new,ensure_ascii=False,indent=1)+'\n')
 report='### RatsRadar 1.0 · Quellenprüfung '+TODAY+'\n\n'+'\n'.join('- '+x for x in sorted(log))+'\n'
 print(report)
 if os.getenv('GITHUB_STEP_SUMMARY'):
  with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as f:f.write(report)
if __name__=='__main__':sync()
