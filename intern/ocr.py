"""German OCR only for documents with no extractable text. Limit large scans."""
import os,subprocess as sp,tempfile,re,json,time,gzip,threading,concurrent.futures as cf
import fetch
from catalog import catalog,rows_of
from collections import Counter
from pathlib import Path
def run(rows,limit=120,budget=3600):
 start=time.monotonic()
 docs=catalog(rows)
 jobs={};stats=Counter()
 for u in docs:
  if not fetch.path(u).exists():continue
  sha,s,*extra=json.loads(fetch.read(u))
  if not extra and not re.search('[a-zA-ZäöüÄÖÜß]{3}',s):
   jobs.setdefault(sha,[]).append((u,max(1,s.count('\f'))))
 jobs=sorted(jobs.items(),key=lambda x:x[1][0][1])
 print('OCR-Kandidaten',len(jobs),flush=True)
 def scan(pair):
  if time.monotonic()-start>budget:return
  sha,links=pair;u,n=links[0]
  if n>limit:stats['long']+=1;return
  try:
   host=fetch.urlsplit(u).hostname
   with fetch.locks.setdefault('ocr'+host,threading.Lock()):
    time.sleep(.8)
    pdf=sp.run(['curl','-fsS','--proto','=https','--max-time','95','--max-filesize','150000000',u],capture_output=True,timeout=105,check=True).stdout
   if fetch.digest(pdf)!=sha:stats['changed']+=1;return
   pages=[]
   for i in range(1,n+1):
    image=sp.run(['pdftoppm','-gray','-scale-to','1600','-f',str(i),'-l',str(i),'-singlefile','-'],capture_output=True,input=pdf,timeout=55,check=True).stdout
    text=sp.run(['tesseract','stdin','stdout','-l','deu'],input=image,capture_output=True,timeout=25,check=True,env={**os.environ,'OMP_THREAD_LIMIT':'1'}).stdout.decode()
    if len(re.findall(r'[a-zäöüßA-ZÄÖÜ]{3,}',text))<4:text=''
    pages.append(text);stats['pages']+=1
   content=gzip.compress(json.dumps([sha,'\f'.join(pages)+'\f','OCR'],ensure_ascii=False).encode(),3)
   for link,_ in links:
    p=fetch.path(link);tmp=p.with_suffix('.ocr');tmp.write_bytes(content);tmp.replace(p)
   stats['readable' if any(pages) else 'empty']+=1
  except Exception as e:stats[type(e).__name__]+=1
 with cf.ThreadPoolExecutor(4) as pool:
  for i,_ in enumerate(pool.map(scan,jobs)):
   if i%20==0:print(i,stats,flush=True)
 print(stats,flush=True)
if __name__=='__main__':
 import sys
 run(rows_of(sys.argv[1]))
