import os,secrets,sys,base64
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
try:
 key=base64.b64decode(os.environ.pop("RATSRADAR_KEY","").strip(),validate=True)
 if len(key)!=32:raise ValueError()
except ValueError:sys.exit("RATSRADAR_KEY fehlt oder hat ein falsches Format.")
import hashlib
secret=base64.b64encode(key)
password=os.environ.pop("RATSRADAR_PASSWORD","").strip().encode()
if len(password)<12:sys.exit("RATSRADAR_PASSWORD fehlt oder zu kurz.")
salt=secrets.token_bytes(16)
key=hashlib.pbkdf2_hmac("sha256",password,salt,1000000,32)
if sys.argv[1:]==["--check"]:
 cipher=AESGCM(key)
 nonce=secrets.token_bytes(12)
 assert cipher.decrypt(nonce,cipher.encrypt(nonce,b"test",None),None)==b"test"
 print("Schlüsselformat und Verschlüsselung erfolgreich geprüft.")
 sys.exit()
src,out=map(Path,sys.argv[1:])
nonce=secrets.token_bytes(12)
payload=base64.b64encode(nonce+AESGCM(key).encrypt(nonce,src.read_bytes(),None)).decode()
shell="""<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">
<title>RatsRadar · Interner Test</title><style>body{background:#f4f7f4;color:#123e39;font:17px/1.5 system-ui;margin:12vh auto;padding:16px;max-width:500px}article{padding:30px;background:white;border-radius:20px}input,button{box-sizing:border-box;width:100%;padding:14px;border:1px solid #aacdc3;border-radius:8px;font:inherit;margin-top:12px}button{background:#104c49;color:white;cursor:pointer}</style>
<article><b>◉ RatsRadar · VERSIONHERE</b><h1>Interner Test</h1><p>Landkreis Esslingen · Anträge, Beratungsergebnisse und Haushalt</p><label>Testkennwort<input type=password id=k autocomplete=current-password autocapitalize=none spellcheck=false></label><button id=openRR>Entsperren</button><p role=status id=hint>Die Suche läuft lokal. Schließen Sie nach dem Test den Tab.</p></article>
<script type="application/octet-stream" id=box>DATAHERE</script>
<script>
const bytes=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0))
const input=document.querySelector('#k')
input.onkeydown=e=>{if(e.key==='Enter')openRR.click()}
openRR.onclick=async()=>{
 let html
 try{
 const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(input.value.trim()),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:bytes('SALTHERE'),iterations:1000000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['decrypt'])
 const b=bytes(box.textContent)
 html=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12)))
 }catch{hint.textContent='Entsperren fehlgeschlagen. Kennwort prüfen und die Datei in einem aktuellen Browser öffnen.';return}
 finally{input.value=''}
 document.open();document.write(html);document.close();rrStart()
}
</script></html>"""
assert AESGCM(key).decrypt(nonce,base64.b64decode(payload)[12:],None)==src.read_bytes()
import re
version=re.search(rb'<title>RatsRadar ([0-9]+(?:[.][0-9]+)+) ',src.read_bytes())
label=' · '+version[1].decode('ascii') if version else ''
shell=shell.replace(' · VERSIONHERE',label)
css=Path(__file__).with_name('ratsradar.css').read_text(encoding='utf-8')
shell=shell.replace('</style>',css+'</style>',1)
pwa=Path(__file__).with_name('pwa')
head='<meta name="theme-color" content="#104c49"><link rel="manifest" href="./manifest.webmanifest"><link rel="apple-touch-icon" href="./rr180.png">'
release=hashlib.sha256(nonce).hexdigest()[:20]
start=(pwa/'start.js').read_text().replace('RR_RELEASE_ID',release)
shell=shell.replace('<title>',head+'<title>',1).replace('document.write(html)', 'document.write(html.replace("<title>",'+repr(head+'<title>')+'))')
shell=shell.replace('const bytes=',start+'\nconst bytes=',1)+'<!--rr-locked-->'
for name in ('manifest.webmanifest','rr180.png','rr192.png','rr512.png','rr-sw.js'):
 (out.parent/name).write_bytes((pwa/name).read_bytes())
(out.parent/'rr-version.json').write_text('{"release":"'+release+'"}')
result=shell.replace('SALTHERE',base64.b64encode(salt).decode()).replace('DATAHERE',payload).encode()
assert secret not in result and password not in result
out.write_bytes(result)
