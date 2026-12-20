"""One private offline HTML, without a web server or PDF binaries."""
import sys,json,gzip,base64,re
from pathlib import Path
src=Path(sys.argv[1]);out=Path(sys.argv[2])
app=Path(__file__).parent/'public/ratsradar'
if not app.exists():app=Path(__file__).parent.parent/'public/ratsradar'
ft=Path(sys.argv[3])
info=json.loads((ft/'status.json').read_text())
m=json.loads((src/'index.json').read_text())
sys.path.insert(0,str(Path(__file__).parent/'db110'))
from build import snapshot
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'repo'))
from council_db import snapshot as council_snapshot
sources,_=council_snapshot()
if set(sources)!={item['city'] for item in m['files']}:
 raise ValueError('Kommunen weichen vom SQLite-Stand ab')
database=snapshot(src,ft,out,m,info,Path('public'),sources)
def module_json(name):
 return database['intern/'+name].decode()
from quality22 import validate, reviewed_plans, confirmed_plans
quality22=validate(src,ft,m,info,module_json)
files=[src/'index.json',src/m['analysis']['file'],*(src/x['file'] for x in m['files']),ft/'status.json',ft/info['records']]
county=ft/'kreis.json'
if not county.exists():county=out.parent/'kreis.json'
if county.exists():files.append(county)
mac=ft/'mac.json'
if not mac.exists():mac=out.parent/'mac.json'
if mac.exists():files.append(mac)
extra=ft/'external.json'
if extra.exists():
 files.append(extra)
elif '--web' in sys.argv:
 import secrets,hashlib
 from cryptography.hazmat.primitives.ciphers.aead import AESGCM
 # One request per session. No term-dependent network requests.
 dest=Path(sys.argv[sys.argv.index('--web')+1])
 index={};raw=bytearray()
 for n in [info['vocabulary'],*info['blocks']]:
  start=len(raw);raw.extend((ft/n).read_bytes());index[n]=[start,len(raw)]
 key=secrets.token_bytes(32);iv=secrets.token_bytes(12)
 body=iv+AESGCM(key).encrypt(iv,bytes(raw),b'RatsRadar093')
 digest=hashlib.sha256(body).hexdigest()
 (dest/('suche-'+digest+'.bin')).write_bytes(body)
 descriptor=out.with_name('external.json')
 descriptor.write_text(json.dumps(dict(digest=digest,size=len(body),key=base64.b64encode(key).decode(),offsets=index)))
 files.append(descriptor)
else:
 files.extend(ft/n for n in [info['vocabulary'],*info['blocks']])
docs=json.loads(gzip.decompress((ft/info['records']).read_bytes()))[1]
assert all(not d[-1] for d in docs)
s=(app/'index.html').read_text().replace('<link rel="stylesheet" href="./rr/app.css">','<style>'+(app/'rr/app.css').read_text()+'</style>')
s=re.sub(r'<title>RatsRadar [^<]+</title>','<title>RatsRadar 3.4 · Landkreis Esslingen</title>',s)
s=s.replace('PDF-Suche für 2026','PDF-Suche ab 2026').replace('PDF-Suche 2026 · <span','PDF-Suche ab 2026 · <span')
s=s.replace('Vor 2026 bleibt die Metadatensuche erhalten.', 'Frühere Jahre können im PDF-Archiv ergänzt werden.')
s=s.replace('<section class="pdfPanel">','<section class="pdfPanel"><details id="rrHistory"></details>')
s=s.replace('<script src="./rr/config.js"></script>','__PACK__')
for f in ['authors','search','app','load']:
 code=(app/('rr/'+f+'.js')).read_text().replace('Version 0.8 · Datenstand','Version 0.8 · Lokal · Datenstand')
 if f=='search':
  archive=out.with_name('archives15.json')
  years=json.loads(archive.read_text()) if archive.exists() else []
  if archive.exists() or "--web" in sys.argv:
   if sorted(y["year"] for y in years)!=list(range(2022,2026)) or any(y["docs"]<=0 for y in years):raise ValueError("PDF-Archiv unvollständig")
  code=code.replace("'use strict'", "'use strict'\nconst rrArchive15="+json.dumps(years).replace('<',r'\u003c')+';',1)
 if f=='app':
  mod=Path(__file__).parent
  mandate=json.dumps(json.loads(module_json('mandate.json')),ensure_ascii=False,separators=(',',':'))
  hook='factionRadar(data,authorMap,ordered,years,snapshot)'
  assert code.count(hook)==1
  code=code.replace(hook,hook+';startMandate('+mandate+')')
  code=re.sub(r'Version 0[.]9[.][56]', 'Version 3.4', code)
  code+='\n'+(mod/'mandate.js').read_text()
  code+='\n'+(mod/'debt.js').read_text().replace('/*DEBT*/{}',(mod/'debt.json').read_text().replace('<',r'\u003c'))+'\n'
  from annual import validate_annual
  annual=validate_annual(json.loads(module_json('annual.json')))
  code+='\n'+(mod/'annual.js').read_text().replace('/*ANNUAL*/{}',json.dumps(annual).replace('<',r'\u003c'))+'\n'
  checked=reviewed_plans(json.loads(module_json('budget.json')),json.loads(module_json('budget_history.json')))
  decisions=confirmed_plans(json.loads(module_json('budget.json')),checked)
  code+='\n'+(mod/'budget.js').read_text().replace('/*DECISIONS*/[]',json.dumps(decisions).replace('<',r'\u003c')).replace('/*CHECKS22*/{}',json.dumps(checked).replace('<',r'\u003c')).replace('/*BUDGET_HISTORY*/{}',module_json('budget_history.json').replace('<',r'\u003c'))
  code=code.replace(';startMandate(', ';startBudget('+module_json('budget.json')+');startMandate(',1)
  from expand import expand
  saved=out.with_name('cases.json')
  cases=json.loads(saved.read_text()) if saved.exists() else expand(src,m,ft,info,app)
  assert cases['date']==m['date'] and isinstance(cases['rows'],list)
  pilot=json.dumps(cases,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
  labels=(mod/'budget.js').read_text().split(' const topics=',1)[1].splitlines()[0]
  code=code.replace('render();ft.start()', 'render();const ready=ft.start();startAsk('+pilot+',data,authorMap,snapshot,request("kreis.json").then(r=>r.json()).catch(()=>null),ready,ft,'+mandate+','+module_json('budget.json')+','+labels+',rrMeetings)',1)
  code+='\n'+(mod/'fees.js').read_text().replace('/*FEES*/{}',(mod/'fees.json').read_text().strip())
  code+='\n'+(mod/'sources.js').read_text()
  flows=json.loads(module_json('flows.local.json'))
  code+='\nconst rrFlows='+json.dumps(flows,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')+';\n'
  code+='\n'+(mod/'monitor.js').read_text()+'\n'+(mod/'projects.js').read_text()+'\n'+(mod/'vorgang.js').read_text()+'\n'+(mod/'ask.js').read_text()+'\n'+(mod/'research.js').read_text()
  code+='\n'+(mod/'calendar.js').read_text()+'\n'+(mod/'home.js').read_text()+'\n'+(mod/'motions.js').read_text()
  import border
  code+='\nconst rrBorderData="'+border.packed(border.read())+'";\n'+(mod/'border.js').read_text()+'\n'
  from region_sources import pack_calendar
  from ical_export import prepare as calendar_export
  meetings=json.dumps(pack_calendar(calendar_export(json.loads(module_json('calendar.local.json')))),ensure_ascii=False).replace('<',r'\u003c')
  from daily import review
  report=review(m,info,json.loads(meetings),json.loads(module_json('budget.json')),json.loads(module_json('mandate.json')))
  from county_index import issues
  county_data=json.loads(county.read_bytes()) if county.exists() else {}
  report['countyDate']=county_data.get('date')
  county_errors=issues(county_data) if county_data else ['Kreisstand fehlt']
  if county_errors:report['errors']['Landkreis Esslingen']=county_errors
  report['release']=quality22
  code+='\nconst rrQuality='+json.dumps(report).replace('<',r'\u003c')+';\n'+(mod/'coverage.js').read_text()
  code=code.replace(' data.push(...additions)', ''' data.push(...additions)
 const rrMeetings='''+meetings+'''
 const rrAdded=rrCombine(data,index,rrMeetings)
 rrEvidence(data,rrMeetings)
 additions.push(...rrAdded.filter(r=>r[1]==='Amtsblatt'))''',1)
  code=code.replace("sumPaper.textContent='Amtsblätter 2026 · '+additions.length+' Einträge aus Wendlingen und Reichenbach'", "sumPaper.textContent='Amtsblätter · '+additions.length+' Einträge aus '+new Set(additions.map(r=>r[0])).size+' Kommunen'")
  code=code.replace('Amtsblatt · Tagesordnung','Amtsblatt · Termine und Ausgaben').replace('Amtsblatt 2026 ·','Amtsblatt ·').replace('nur für 2026 erfasst','ab 2026 und für aktivierte Archivjahre verfügbar')
  code=code.replace("year.value=years.at(-1)", "year.value=years.filter(y=>y<=Number(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric'}).format(new Date()))).at(-1)")
  code=code.replace('kRoot.replaceChildren()', "kRoot.replaceChildren();count+=rrRegion(kRoot,rrMeetings._extra?.['Region Stuttgart'],filter,matches)")
  code=code.replace("Kreis 2026 · ","Kreis ab 2026 · ").replace("coverage.textContent='2026 · ","coverage.textContent='Ab 2026 · ")
  code=code.replace('startAsk(', 'rrCoverage(data,index,rrMeetings,snapshot,'+module_json('budget.json')+','+mandate+',authorMap);startCalendar(rrMeetings'+','+module_json('calendars.json')+',data,'+module_json('budget.json')+','+labels+',authorMap,topics,rules,ft);startAsk(',1)
 if f=='load':
  code=code[:code.index('const baseURL=')]+'''const baseURL=new URL("https://offline.invalid/");
let externalData
async function getIndex(){
 const m=await (await request('external.json')).json()
 if(!/^[a-f0-9]{64}$/.test(m.digest))throw Error('Indexkennung')
 const response=await fetch('./suche-'+m.digest+'.bin',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(90000)})
 if(!response.ok)throw Error('Download')
 const buf=new Uint8Array(await response.arrayBuffer())
 if(buf.length!==m.size)throw Error('Unvollständig')
 const key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(m.key),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
 const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.subarray(0,12),additionalData:new TextEncoder().encode('RatsRadar093')},key,buf.subarray(12))
 return {bytes,offsets:m.offsets}
}
async function request(url){
 const name=String(url).split('/').pop()
 const node=packed[name]
 if(!node&&packed['external.json']&&name.endsWith('.bin')){
  externalData??=getIndex().catch(e=>{externalData=null;throw e})
  const {bytes,offsets}=await externalData
  if(!offsets[name])throw Error('Indexdatei fehlt')
  return new Response(bytes.slice(...offsets[name]))
 }
 if(!node)throw Error('Datei fehlt')
 const encoded=bundle.slice(node[0],node[1])
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))
 return name.endsWith('.bin')?new Response(bytes):new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')))
}
'''+code[code.index('async function checked'):]
 assert '</script' not in code.lower()
 s=s.replace('<script src="./rr/'+f+'.js"></script>','<script>'+code+'</script>')
assert "<script src=" not in s
css=Path(__file__).with_name('ratsradar.css').read_text(encoding='utf-8')
s=s.replace('<nav>', '<style id="rr-theme">'+css+'</style><nav>',1)
assert 'id="rr-theme"' in s
from daily import stamp
updated=stamp(report)
if updated:
 assert '</nav>' in s
 s=s.replace('</nav>', '<small style="flex:1 0 100%;text-align:right;font-size:13px;font-weight:500">'+updated+'</small></nav>',1)
before,after=s.split('__PACK__')
with out.open('w') as stream:
 stream.write(before)
 stream.write('<script type="application/octet-stream" id="payload">')
 pos=0;offsets={}
 for p in dict.fromkeys(files):
  if 'repo/source/'+p.name in database:
   b=database['repo/source/'+p.name]
  elif p==county:
   b=database['intern/kreis2026.json']
  elif p==ft/info['records']:
   b=database['packed/records.bin']
  else:
   b=p.read_bytes()
  if p.suffix!='.bin':b=gzip.compress(b,mtime=0)
  data=base64.b64encode(b).decode()
  offsets[p.name]=[pos,pos+len(data)]
  stream.write(data);pos+=len(data)
 stream.write('</script><script>const bundle=document.getElementById("payload").textContent,packed='+json.dumps(offsets)+';</script>')
 stream.write(after)
print(len(docs),out.stat().st_size)
