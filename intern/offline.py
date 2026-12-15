"""One private offline HTML, without a web server or PDF binaries."""
import sys,json,gzip,base64,re
from pathlib import Path
src=Path(sys.argv[1]);out=Path(sys.argv[2])
app=Path(__file__).parent/'public/ratsradar'
if not app.exists():app=Path(__file__).parent.parent/'public/ratsradar'
ft=Path(sys.argv[3])
info=json.loads((ft/'status.json').read_text())
m=json.loads((src/'index.json').read_text())
files=[src/'index.json',src/m['analysis']['file'],*(src/x['file'] for x in m['files']),ft/'status.json',ft/info['records'],ft/info['vocabulary'],*(ft/n for n in info['blocks'])]
docs=json.loads(gzip.decompress((ft/info['records']).read_bytes()))[1]
assert all(not d[-1] for d in docs)
s=(app/'index.html').read_text().replace('<link rel="stylesheet" href="./rr/app.css">','<style>'+(app/'rr/app.css').read_text()+'</style>')
s=s.replace('<script src="./rr/config.js"></script>','__PACK__')
for f in ['authors','search','app','load']:
 code=(app/('rr/'+f+'.js')).read_text().replace('Version 0.8 · Datenstand','Version 0.8 · Lokal · Datenstand')
 if f=='load':
  code=code[:code.index('const baseURL=')]+'''const baseURL=new URL("https://offline.invalid/");
async function request(url){
 const name=String(url).split('/').pop()
 const node=packed[name]
 if(!node)throw Error('Datei fehlt')
 const bytes=Uint8Array.from(atob(bundle.slice(node[0],node[1])),c=>c.charCodeAt(0))
 return name.endsWith('.bin')?new Response(bytes):new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
}
'''+code[code.index('async function checked'):]
 assert '</script' not in code.lower()
 s=s.replace('<script src="./rr/'+f+'.js"></script>','<script>'+code+'</script>')
before,after=s.split('__PACK__')
with out.open('w') as stream:
 stream.write(before)
 stream.write('<script type="application/octet-stream" id="payload">')
 pos=0;offsets={}
 for p in dict.fromkeys(files):
  b=p.read_bytes()
  if p.suffix!='.bin':b=gzip.compress(b,mtime=0)
  data=base64.b64encode(b).decode()
  offsets[p.name]=[pos,pos+len(data)]
  stream.write(data);pos+=len(data)
 stream.write('</script><script>const bundle=document.getElementById("payload").textContent,packed='+json.dumps(offsets)+';</script>')
 stream.write(after)
print(len(docs),out.stat().st_size)
