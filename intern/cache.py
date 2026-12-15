"""Store only the allowed terms per page. Never archive raw PDF text or HTML."""
import gzip,json,os,sys,re,secrets
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import base64
import fetch,privacy
aes=AESGCM(base64.b64decode(os.environ.pop("RATSRADAR_KEY").strip(),validate=True))
aad=b"RR093-filtered-v1"+bytes.fromhex(fetch.digest(Path(__file__).with_name('privacy.py').read_bytes()))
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
  if 'FILTER093' in extra or 'SKIP093' in extra:
   out=[sha,txt,*extra]
  elif privacy.excluded(txt):
   out=[sha,'rrplaceholder','SKIP093']
  else:
   if not re.search('[a-zA-ZäöüÄÖÜß]{3}',txt):continue
   pages=[' '.join(sorted(privacy.tokens(t))) or 'rrplaceholder' for t in txt.rstrip('\f').split('\f')]
   out=[sha,'\f'.join(pages)+'\f','FILTER093',*(['OCR'] if 'OCR' in extra else [])]
  records.append([p.name,p.stat().st_mtime,out])
 nonce=secrets.token_bytes(12)
 path.write_bytes(nonce+aes.encrypt(nonce,gzip.compress(json.dumps(records).encode(),3),aad))
 print(len(records),'gefilterte Cache-Einträge')
