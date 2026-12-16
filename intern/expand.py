"""Use the same grouping as Fraktionsradar. Only build on the 2026 snapshot."""
from pathlib import Path
import json,subprocess,re,gzip,collections
root=Path(__file__).parent
def title_matches(note,r):
 return note['title']==r[3]
def expand(src,m,ft,info,app):
 js=(app/'rr/app.js').read_text()
 script=(app/'rr/authors.js').read_text()+"""
 const {data,sources,cities}=JSON.parse(require('fs').readFileSync(0,'utf8'))
 const authors=buildAuthors(data),allTowns=cities,control={checked:true},safeLink=u=>/^https:/.test(u)
 """+js[js.index(' const grouped=new Map()',js.index('function factionRadar')):js.index(' control.onchange=',js.index('function factionRadar'))].replace("const panel=$('frPilot'), control=$('frSource')","")+"""
 for(const source of sources)importSource(source)
 combine()
 console.log(JSON.stringify(items))
 """
 towns=sorted(f['city'] for f in m['files'])
 data=[r for f in m['files'] for r in json.loads((src/f['file']).read_text()) if r[4]==2026]
 items=json.loads(subprocess.check_output(['node','-e',script],input=json.dumps(dict(data=data,sources=info.get('pilot',{}).get('sources',[]),cities=towns)).encode()))
 refs,docs=json.loads(gzip.decompress((ft/info['records']).read_bytes()))
 byrow=collections.defaultdict(list)
 for ids,kind,url,*rest in docs:
  if kind.startswith('Beschluss') and url.startswith('https://'):
   for i in ids:byrow[tuple(refs[i][:6])].append(url)
 out=[]
 for x in items:
  c=x['c'];rs=x['rows'];r=rs[0]
  ha=next((v for v in rs if re.fullmatch(r'HA/\d+/2026',v[2])),None) if c=='Esslingen am Neckar' else None
  if ha:r=ha
  if r[3].startswith('Verwendung von Haushaltsmitteln für das Haushaltsjahr 2026'):continue
  links=list(dict.fromkeys(u for v in rs for u in byrow[tuple(v[:6])]))
  url=next((v[5] for v in rs if v[5].startswith('https://')),None)
  if not url:continue
  entry=dict(city=c,ref=r[2],party=x.get('parties',x['name']),title=r[3],url=url,scope=x['kind'],year=x.get('budget',''),history=[],state='Ergebnis offen',decision='',money='',why='',body='',pos='',vote='',checked=False)
  if ha:
   entry.update(k=ha[2].split('/')[1],url=ha[5])
  for u in links:
   entry['history'].append(['','Beschluss / Protokoll',u])
  if x.get('check'):entry['warning']='Zuordnung im Sammeldokument prüfen.'
  out.append(entry)
 for v in data:
  if v[0] in ('Lichtenwald','Neuhausen a.d.F.') and re.search('Anträge (zum Haushaltsplan|der Fraktionen)',v[3],re.I) and v[5].startswith('https://') and not any(e['url']==v[5] and e['title']==v[3] for e in out):
   out.append(dict(city=v[0],ref=v[2],party='Nicht zugeordnet',title=v[3],url=v[5],scope='Sammelberatung',year='',history=[['','Protokoll',u] for u in byrow[tuple(v[:6])]],state='Sammelberatung',decision='',money='',why='',body='',pos='',vote='',checked=False))
 from decisions import enrich
 enrich(out,docs)
 return dict(towns=towns,rows=out,date=m['date'])


