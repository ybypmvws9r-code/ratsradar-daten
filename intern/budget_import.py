"""Administrative import. Never copy a supplied PDF to Git or Pages."""
import argparse, csv, hashlib, json, subprocess, tempfile
from pathlib import Path
import module_store
from budget_history import ROOT,TOPICS,YEARS,towns,extract,ocr_values,baseline

def read_rows(path,count):
 result={}
 with path.open(encoding='utf-8-sig',newline='') as f:
  for row in csv.DictReader(f,delimiter=';'):
   y,k,v,p=int(row['Jahr']),row['Produktgruppe'],int(row['Euro']),int(row['PDF-Seite'])
   if y not in YEARS or k not in TOPICS or v<0 or v>10**10 or not 1<=p<=count or k in result.get(y,{}):
    raise ValueError('Ungültige oder doppelte Zeile')
   result.setdefault(y,{})[k]=[v,p]
 return result

def run(pdf,city,draft,rows=None,apply=False,dest=None):
 pdf=pdf.resolve()
 if city not in towns or pdf.stat().st_size>200000000:raise ValueError('Kommune oder Dateigröße')
 data=pdf.read_bytes()
 if not data.startswith(b'%PDF'):raise ValueError('PDF erwartet')
 digest=hashlib.sha256(data).hexdigest()
 text=subprocess.check_output(['pdftotext','-layout',pdf,'-'],timeout=150).decode()
 seed=next((d for d in module_store.load('budget') if d['name']==city),{})
 if rows:values=read_rows(rows,text.count('\f'))
 elif len(text.strip())<8000:values=ocr_values(pdf,city,seed)
 else:values=extract(city,text)
 if not any(values.values()):raise ValueError('Keine sicheren Planwerte. Geprüfte Tabelle mit --rows ergänzen.')
 docs=module_store.load('budget_history') if dest is None else json.loads(dest.read_text())
 for y,vals in values.items():
  existing=baseline(seed,y)
  for d in docs.get(city,[]):
   if d['year']==y:
    for k,(v,p) in d['values'].items():existing.setdefault(k,v)
  new={}
  for k,(v,p) in vals.items():
   if k not in existing:new[k]=[v,p]
   elif v==existing[k]:continue
   print(city,y,k,TOPICS[k],v,'EUR S.',p,'neu' if k in new else 'Konflikt, bisheriger Wert bleibt')
  if new:
   label='Eingereichte Planunterlage'+(' · Entwurf' if draft or 'entwurf' in text[:900].lower() else '')
   docs.setdefault(city,[]).append(dict(year=y,label=label,digest=digest,url='',values=new))
 if apply and dest is None:
  module_store.write({'budget_history':docs})
 elif apply:
  with tempfile.NamedTemporaryFile('w',dir=dest.parent,delete=False,encoding='utf8') as out:
   json.dump(docs,out,ensure_ascii=False,separators=(',',':'),sort_keys=True)
  Path(out.name).replace(dest)
 else:print('Vorschau – keine Änderungen gespeichert.')

if __name__=='__main__':
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('pdf',type=Path)
 parser.add_argument('city',choices=towns)
 parser.add_argument('--draft',action='store_true')
 parser.add_argument('--rows',type=Path,help='Geprüfte CSV: Jahr;Produktgruppe;Euro;PDF-Seite')
 parser.add_argument('--apply',action='store_true')
 run(**vars(parser.parse_args()))
