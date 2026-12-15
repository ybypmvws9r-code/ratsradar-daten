import os,secrets,sys,base64
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
try:
 key=base64.b64decode(os.environ.pop("RATSRADAR_KEY","").strip(),validate=True)
 if len(key)!=32:raise ValueError()
except ValueError:sys.exit("RATSRADAR_KEY fehlt oder hat ein falsches Format.")
secret=base64.b64encode(key)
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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>RatsRadar · Interner Test</title><style>body{background:#f4f7f4;color:#123e39;font:17px/1.5 system-ui;margin:12vh auto;padding:16px;max-width:500px}article{padding:30px;background:white;border-radius:20px}input,button{box-sizing:border-box;width:100%;padding:14px;border:1px solid #aacdc3;border-radius:8px;font:inherit;margin-top:12px}button{background:#104c49;color:white;cursor:pointer}</style>
<article><b>◉ RatsRadar · 0.8.1</b><h1>Interner Test</h1><p>Landkreis Esslingen · PDF-Suche 2026</p><label>Separaten Zugangsschlüssel einfügen<input type=password id=k autocomplete=off></label><button id=openRR>Entsperren</button><p role=status id=hint>Die Suche läuft lokal. Schließen Sie nach dem Test den Tab.</p></article>
<script type="application/octet-stream" id=box>DATAHERE</script>
<script>
const bytes=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0))
const input=document.querySelector('#k')
input.onkeydown=e=>{if(e.key==='Enter')openRR.click()}
openRR.onclick=async()=>{
 let html
 try{
 const key=await crypto.subtle.importKey('raw',bytes(input.value.trim()),'AES-GCM',false,['decrypt'])
 const b=bytes(box.textContent)
 html=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12)))
 }catch{hint.textContent='Entsperren fehlgeschlagen. Schlüssel prüfen und die Datei in einem aktuellen Browser öffnen.';return}
 finally{input.value=''}
 document.open();document.write(html);document.close()
}
</script></html>"""
assert AESGCM(key).decrypt(nonce,base64.b64decode(payload)[12:],None)==src.read_bytes()
result=shell.replace('DATAHERE',payload).encode()
assert secret not in result
out.write_bytes(result)
