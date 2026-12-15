"""Store only the allowed terms per page. Never archive raw PDF text or HTML."""
import gzip,json,os,sys,re,secrets
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import base64
from indexer import normalize,allowed,fetch
aes=AESGCM(base64.b64decode(os.environ.pop("RATSRADAR_KEY").strip(),validate=True))
aad=b"RR081-filtered-v1"+bytes.fromhex(fetch.digest(Path(__file__).with_name('begriffe.txt').read_bytes()))
path=Path(os.environ['RUNNER_TEMP'])/'rr-filtered.enc'
if sys.argv[1]=='restore':
 if not path.exists():sys.exit()
 b=path.read_bytes()
 try:records=json.loads(gzip.decompress(aes.decrypt(b[:12],b[12:],aad)))
 except Exception:sys.exit('Cache unlesbar. Cache in GitHub Actions löschen.')
 for name,mtime,data in records:
  if not re.fullmatch(r'[a-f0-9]{64}\.text\.gz',name):raise ValueError()
  p=fetch.cache/name
  p.write_bytes(gzip.compress(json.dumps(data).encode(),2))
  os.utime(p,(mtime,mtime))
else:
 records=[]
 for p in fetch.cache.glob('*.text.gz'):
  sha,txt,*extra=json.loads(gzip.decompress(p.read_bytes()))
  if not re.search('[a-zA-ZäöüÄÖÜß]{3}',txt):continue
  pages=[]
  for t in txt.rstrip('\f').split('\f'):
   words=set(re.findall('[a-zäöüß0-9]+',normalize(t).lower().replace('ß','ss')))
   pages.append(' '.join(sorted(words&allowed)) or 'rrplaceholder')
  records.append([p.name,p.stat().st_mtime,[sha,'\f'.join(pages)+'\f',*(['OCR'] if extra else [])]])
 nonce=secrets.token_bytes(12)
 path.write_bytes(nonce+aes.encrypt(nonce,gzip.compress(json.dumps(records).encode(),3),aad))
 print(len(records),'gefilterte Cache-Einträge')
