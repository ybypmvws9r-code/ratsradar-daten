"""Public documents only. No PDFs persisted. Private local cache, never deploy this folder."""
import concurrent.futures as cf, subprocess as sp, hashlib, gzip, json, time, os, re, threading
from pathlib import Path
from urllib.parse import urlsplit
cache=Path(os.getenv('RR_CACHE','/tmp/rr08cache'))
cache.mkdir(exist_ok=True,parents=True)
def digest(b):return hashlib.sha256(b).hexdigest()
def key(u):return digest(u.encode())
def path(u,pdf=True):return cache/(key(u)+('.text.gz' if pdf else '.page.gz'))
def read(u,pdf=True):return gzip.decompress(path(u,pdf).read_bytes()).decode()
locks={};last={}
login_pages=set()
def fetch(u,pdf=True,large=False,*,_target=None):
 if not pdf:login_pages.discard(u)
 p=path(u,pdf)
 if p.exists() and time.time()-p.stat().st_mtime < (30 if pdf else 1)*86400:return 'cached'
 host=urlsplit(u).hostname
 if not host or not u.startswith('https://') or not (host.endswith(('.ris-portal.de','.gremien.info')) or host in ['www.altenriet.de','www.schlaitdorf.de','ris.aichwald.de','www.leinfelden-echterdingen.sitzung-online.de','ris.esslingen.de','meeting-mobile.de','www.kohlberg.de','www.hochdorf.de','www.lichtenwald.de','lichtenwald.mein-intra.net']):return 'domain'
 inspect_page=not pdf and host in ('www.leinfelden-echterdingen.sitzung-online.de','ris.esslingen.de')
 target=_target or u
 if _target:
  src,dst=urlsplit(u),urlsplit(target)
  if (not inspect_page or dst.scheme!='https' or dst.netloc!=src.netloc or dst.username is not None
      or dst.path.rstrip('/')!=src.path.rstrip('/') or dst.query!=src.query):
   return 'redirect-rejected'
 try:
  with locks.setdefault(host,threading.Semaphore(2)):
   with locks.setdefault('time'+host,threading.Lock()):
    time.sleep(max(0,last.get(host,0)+0.85-time.monotonic()))
    last[host]=time.monotonic()
   if not pdf and host=='ris.esslingen.de':time.sleep(1.0)
   a=sp.run(['curl','-fsS','--proto','=https','--connect-timeout','15' if not pdf else '8','--max-time','100' if large else '35','--max-filesize','150000000' if large else '45000000',*(['-w','\\n%{http_code}\\n%{redirect_url}'] if inspect_page else []),target],capture_output=True,timeout=110 if large else 40)
   if a.returncode:
    if b'429' in a.stderr:last[host]=time.monotonic()+60
    return 'curl'+str(a.returncode)
   b=a.stdout
  if inspect_page:
   b,code,redirect=b.rsplit(b'\n',2)
   if code in (b'301',b'302',b'303',b'307',b'308'):
    dest=urlsplit(redirect.decode('utf-8'))
    if (dest.scheme=='https' and dest.netloc==host and
        dest.path.rstrip('/').lower() in ('/logon','/login')):
     login_pages.add(u)
     return 'login-required'
    if not redirect or _target:return 'redirect-unresolved'
    return fetch(u,False,large,_target=redirect.decode('utf-8'))
   if code!=b'200':return 'page-http-'+code.decode('ascii')
  if pdf:
   if b'%PDF-' not in b[:500]:return 'noPDF'
   a=sp.run(['pdftotext','-enc','UTF-8','-','-'],input=b,capture_output=True,timeout=60 if large else 25)
   if a.returncode:return 'extract'
   b=json.dumps([digest(b),a.stdout.decode()],ensure_ascii=False).encode()
  elif not b:return 'empty'
  tmp=p.with_suffix('.tmp');tmp.write_bytes(gzip.compress(b,3));tmp.replace(p)
  return 'ok'
 except Exception as e:return type(e).__name__
def run(urls,pdf=True):
 from collections import Counter,defaultdict,deque
 groups=defaultdict(deque)
 for url in dict.fromkeys(urls):groups[urlsplit(url).hostname].append(url)
 q=[]
 while groups:
  for h in list(groups):
   q.append(groups[h].popleft())
   if not groups[h]:del groups[h]
 print(len(q),'jobs',flush=True)
 counts=Counter()
 def task(u):
  result=fetch(u,pdf)
  counts[result]+=1
  if sum(counts.values())%100==0:print(counts,flush=True)
 with cf.ThreadPoolExecutor(12) as pool:list(pool.map(task,q))
 print(counts,flush=True)

def oversized(u):
 """One-off, bounded retry for large confirmed sources using temporary disk space."""
 import tempfile
 if path(u).exists():return 'cached'
 host=urlsplit(u).hostname
 if not u.startswith('https://') or not (host.endswith('.ris-portal.de') or host=='ris.esslingen.de'):return 'domain'
 try:
  with tempfile.TemporaryDirectory() as temp:
   f=Path(temp)/'input.pdf'
   a=sp.run(['curl','-fsS','--proto','=https','--connect-timeout','12','--max-time','260','--max-filesize','400000000',u,'-o',str(f)],capture_output=True,timeout=270)
   if a.returncode:return 'curl'+str(a.returncode)
   with f.open('rb') as stream:
    if b'%PDF-' not in stream.read(500):return 'noPDF'
    stream.seek(0)
    sha=hashlib.file_digest(stream,'sha256').hexdigest()
   a=sp.run(['pdftotext','-enc','UTF-8',str(f),'-'],capture_output=True,timeout=100)
   if a.returncode:return 'extract'
   p=path(u);tmp=p.with_suffix('.tmp')
   tmp.write_bytes(gzip.compress(json.dumps([sha,a.stdout.decode()],ensure_ascii=False).encode(),3));tmp.replace(p)
   return 'ok'
 except Exception as e:return type(e).__name__
