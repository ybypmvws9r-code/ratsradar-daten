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
def build(source,out,private=False):
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 rows=rows_of(source);links=catalog(rows)
 if not rows or not links:raise ValueError('Keine Quellen')
 status=defaultdict(Counter)
 for r in rows:status[r[0]]['rows']+=1
 groups=defaultdict(set);allrows=defaultdict(set)
 ids={};entries=[];inv=defaultdict(lambda:array('I'))
 pages=0;void=0;ocr_count=0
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
 tmp=out/'status.tmp';tmp.write_bytes(encode(info));tmp.replace(out/'status.json')
 print({k:v for k,v in info.items() if isinstance(v,int)},len(words),'Wörter',len(blocks),'Blöcke',flush=True)
if __name__=='__main__':build(sys.argv[1],sys.argv[2],'--private' in sys.argv)
