"""Encrypted history for incremental agenda updates. Never place the cleartext in Pages."""
import base64, json, os, gzip, sys
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from hashlib import sha256
root=Path(__file__).parent
path=root/'calendar.enc'
context=b'RatsRadar-calendar-v1'
def save(rows,cipher):
    nonce=os.urandom(12)
    raw=gzip.compress(json.dumps(rows,ensure_ascii=False).encode())
    path.write_bytes(base64.b64encode(nonce+cipher.encrypt(nonce,raw,context)))
def cipher():
    return AESGCM(sha256(context+base64.b64decode(os.environ.pop('RATSRADAR_KEY').strip(),validate=True)).digest())
if __name__=='__main__':
    aes=cipher()
    blob=base64.b64decode(path.read_bytes())
    rows=json.loads(gzip.decompress(aes.decrypt(blob[:12],blob[12:],context)))
    if '--refresh' in sys.argv:
        from calendar_sync import run
        new=run(rows)
        from supplement import refresh
        new['_extra']=refresh(new,rows.get('_extra',{}))
        if rows!=new:save(new,aes)
        rows=new
    elif '_extra' not in rows:
        from supplement import refresh
        rows['_extra']=refresh(rows,{})
    (root/'calendar.local.json').write_text(json.dumps(rows,ensure_ascii=False))
    print(sum(bool(r) for r in rows.values()),'gespeicherte Ratstermine')
