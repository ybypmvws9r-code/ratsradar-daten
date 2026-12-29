"""Only match public documents by agenda item, never by meeting alone."""
import json,re,html
from collections import defaultdict,Counter
from urllib.parse import urljoin,urlsplit,unquote
from pathlib import Path
import fetch
from detail import links_of

def clean(s):return ' '.join(html.unescape(re.sub('<[^>]+>',' ',s)).split())
def norm(s):return re.sub(r'[^a-zäöüß0-9]','',s.lower())
def page(u):
 if u.lower().endswith('.pdf'):return None
 if '.gremien.info/meeting/' in u:return u.split('/meeting/')[0]+'/api.php?json=true&platform=web&id=meetings&action=get&meeting_id='+u.split('/')[-1]+'&with_agenda_item_documents=true'
 if 'lichtenwald.de/' in u:
  z=re.search('view/([0-9]+)/([0-9-]+)',u)
  if z:return 'https://lichtenwald.mein-intra.net/councilservice/entry/fetch/id/'+z[1]+'/start/'+z[2]
 return u
def current_year():
 import datetime
 from zoneinfo import ZoneInfo
 return datetime.datetime.now(ZoneInfo('Europe/Berlin')).year
def rows_of(folder):
 p=Path(folder)
 data=[]
 for x in json.loads((p/'index.json').read_text())['files']:
  data.extend(json.loads((p/x['file']).read_text()))
 # Use the same deduplication and record keys as the in-browser search.
 local=Path(__file__).with_name('calendar.local.json')
 if local.exists():
  import subprocess
  fn=local.with_name('coverage.js').read_text()
  js=fn+'''
const [rows,cal]=JSON.parse(require('fs').readFileSync(0,'utf8'))
process.stdout.write(JSON.stringify(rrCombine(rows,{years:[]},cal)))'''
  added=json.loads(subprocess.check_output(['node','-e',js],input=json.dumps([data,json.loads(local.read_text())]).encode(),timeout=30))
  allowed=json.loads(local.with_name('calendars.json').read_text())
  for r in added:
   if r[1]=='Amtsblatt' or not r[0] in allowed:continue
   if urlsplit(r[5]).hostname!=urlsplit(allowed[r[0]]).hostname or not r[5].startswith('https://'):continue
   if r[0] in ('Aichwald','Schlaitdorf','Altenriet','Lichtenwald','Hochdorf','Kohlberg','Lenningen') or '.ris-portal.de/' in r[5] or '.gremien.info/' in r[5]:
    data.append(r)
 year=current_year()
 return [r for r in data if 2026<=r[4]<=year and r[1]!='Nur Tagesordnungstitel']
def items(r,t):
 c,typ,ref,title,y,u=r[:6]
 if not page(u):
  if 'einladung' not in ref.lower() or (c=='Altenriet' and typ=='Sitzungsunterlage'):yield u,ref
 elif '/vorgang/' in u or 'vo020?' in u:
  yield from links_of(u,t)
 elif '.ris-portal.de' in u:
  for part in t.split('<div class="top-item">')[1:]:
   m=re.search(r'<p>\s*<span>(.*?)</span>\s*<span>(.*?)</span>',part,re.S)
   if not m or norm(clean(m[2]))!=norm(title):continue
   if ' · TOP ' in ref and ref.split(' · ')[1]!='TOP '+clean(m[1]):continue
   for url,kind in re.findall(r'data-href="([^"]*singleDocument[^"]*)"\s+data-docid="\d+"\s+data-type="([^"]*)"',part):
    if kind not in ('SitzungseinladungBrief','Sitzungsbekanntmachung','Sitzungsniederschrift'):
     yield html.unescape(url).replace(':443/','/'),kind.replace('SitzungsunterlageTOP','Sitzungsunterlage')
 elif '.gremien.info' in u:
  for item in json.loads(t)['agenda_items']:
   number=str(item['number']).strip()
   if ref.split(' · ')[0].strip()!=('TOP '+number).strip() or not norm(title) or norm(clean(item.get('title') or ''))!=norm(title):continue
   if not number and sum(norm(clean(i.get('title') or ''))==norm(title) for i in json.loads(t)['agenda_items'])!=1:continue
   for x in item.get('documents') or []:yield x['documentUrl'],x['documentType']['name']
 elif 'aichwald.de' in u:
  for part in t.split('class="tofnum">')[1:]:
   if clean(part.split('</td>')[0])!=ref:continue
   for x in re.findall(r'href="(getfile.php[^"]+)" title="Dokument Download Dateityp: pdf',part.split('</tr>')[0]):yield urljoin(u,html.unescape(x)),'Sitzungsunterlage'
 elif 'meeting-mobile.de' in u:
  ref=ref.split(' · ')[0].strip()
  for part in t.split('<td class="meetingSubNoC">')[1:]:
   if 'TOP '+clean(part.split('</td>')[0])!=ref:continue
   for x in re.findall(r'href="([^"]+/download\?[^"]*)"',part):
    x=html.unescape(x)
    if c=='Lenningen' and ref=='TOP 00' and norm(title)=='einladung':
     if 'einladung' in x.lower():yield urljoin(u,x),'Einladung'
    elif 'einladung' not in x.lower():yield urljoin(u,x),unquote(x.split('file=')[-1])
 elif 'lichtenwald.de' in u:
  for v in json.loads(t)['data']['entry']['topics']:
   if v['visibility']==1 and 'TOP '+str(v['numeration'])==ref and norm(v['label'])==norm(title):
    for x in v['documents-topic']:
     if x['filename'].lower().endswith('.pdf'):yield 'https://lichtenwald.mein-intra.net/data/file/'+x['link'],x['description']
 elif 'hochdorf.de/' in u:
  for h,block in re.findall('<h3[^>]*>(.*?)</h3>(.*?)(?=<h3|$)',t,re.S):
   if clean(h)!=title.split(' · ')[0]:continue
   yield from links_of(u,block)
 elif 'kohlberg.de/' in u:
  for x in re.findall(r'href="([^"]+\.pdf)"',t,re.I):
   if str(r[4]) in x and 'bericht' in x.lower():yield urljoin(u,x),'Sitzungsbericht'
def public_files():
 local=Path(__file__).with_name('calendar.local.json')
 files=defaultdict(list)
 if local.exists():
  for session in json.loads(local.read_text()).get('_extra',{}).get('Lichtenwald',{}).get('sessions',[]):
   for nr,title,link in session.get('publicFiles',[]):
    if not link.startswith('councilservice/') or not link.lower().endswith('.pdf'):continue
    if any(v in unquote(link) for v in ('..','?', '#',chr(92),chr(10),chr(13))):continue
    files[page(session['url']),nr,norm(title)].append('https://lichtenwald.mein-intra.net/data/file/'+link)
 return files

def catalog(rows):
 files=public_files()
 result={};errors=Counter();texts={}
 for i,r in enumerate(rows):
  u=page(r[5])
  try:
   if r[0]=='Lichtenwald' and u and urlsplit(u).hostname=='lichtenwald.mein-intra.net':
    nr=r[2].split(' · ')[0].removeprefix('TOP ')
    for link in files.get((u,nr,norm(r[3])),[]):
     result.setdefault(link,['Sitzungsunterlage',set()])[1].add(i)
    continue
   if u in fetch.login_pages:continue
   if u and u not in texts:texts[u]=fetch.read(u,False)
   for link,label in items(r,texts.get(u,'')):
    if urlsplit(link).hostname!=urlsplit(u or r[5]).hostname or not link.startswith('https://'):continue
    result.setdefault(link,[label,set()])[1].add(i)
  except (OSError,ValueError,TypeError,KeyError,UnicodeError):errors[r[0]]+=1
 if errors:print('Unlesbare Quellseiten (Einträge)',errors,flush=True)
 return result
