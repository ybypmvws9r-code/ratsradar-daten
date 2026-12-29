"""Run from repo/ while building GitHub Pages. Never put the extraction cache in public."""
import json, os, re, time
from pathlib import Path
import fetch
from catalog import rows_of,catalog,page
from indexer import build

def main():
 source=Path('public')
 app=source/'ratsradar'
 if fetch.cache.resolve().is_relative_to(source.resolve()):raise ValueError('Cache muss außerhalb der Website liegen')
 rows=rows_of(source)
 pages=list(dict.fromkeys(page(r[5]) for r in rows if page(r[5])))
 # Recheck the public directory daily. Discard data from removed source pages.
 for u in pages:
  p=fetch.path(u,False)
  if p.exists() and time.time()-p.stat().st_mtime>20*3600:p.unlink()
 # Lichtenwald public links already come from the rendered municipal agenda.
 pages=[u for u in pages if not u.startswith('https://lichtenwald.mein-intra.net/councilservice/')]
 fetch.run(pages,False)
 retry=[u for u in pages if u not in fetch.login_pages and not fetch.path(u,False).exists()]
 if retry:
  print(len(retry),'Portalseiten erneut abrufen',flush=True)
  time.sleep(10)
  fetch.run(retry[:50],False)
  missing=sum(u not in fetch.login_pages and not fetch.path(u,False).exists() for u in retry)
  if missing:print(f'::warning::{missing} Portalseiten weiterhin nicht abrufbar')
 if fetch.login_pages:print(len(fetch.login_pages),'Portalseiten mit Anmeldepflicht, kein weiterer Versuch in diesem Lauf')
 links=catalog(rows)
 if len(links)<len(rows):raise RuntimeError('Unvollständiger Portalkatalog')
 banned=set(Path(__file__).with_name('exclude.txt').read_text().splitlines()) if Path(__file__).with_name('exclude.txt').exists() else set()
 urls=[u for u in links if u not in banned]
 keep={fetch.path(u) for u in urls}|{fetch.path(u,False) for u in pages}
 for p in fetch.cache.glob('*.gz'):
  if p not in keep and re.fullmatch('[a-f0-9]{64}[.](page|text)[.]gz',p.name):p.unlink()
 # Revalidate a stable share of unchanged files every day, plus all new links.
 for u in urls:
  p=fetch.path(u)
  if p.exists() and (time.time()-p.stat().st_mtime>30*86400 or int(fetch.key(u)[:8],16)%30==int(time.time()//86400)%30 and time.time()-p.stat().st_mtime>20*3600):p.unlink()
 fetch.run(urls)
 for u in [x for x in urls if not fetch.path(x).exists()][:40]:fetch.fetch(u,large=True)
 for u in [x for x in urls if not fetch.path(x).exists()][:4]:fetch.oversized(u)
 if os.getenv('RR_OCR')=='1':
  import ocr
  ocr.run(rows,budget=3600)
 # Never ship private text chunks or old releases, even when building locally.
 out=Path(os.environ['RUNNER_TEMP'])/'ft'
 if out.exists():raise RuntimeError('Bitte mit einem frischen Ausgabeverzeichnis ohne ft beginnen.')
 build(source,out)
 info=json.loads((out/'status.json').read_text())
 if info['covered']<len(rows)*0.7:raise RuntimeError('Abdeckung unter 70 Prozent. Veröffentlichung gestoppt.')
 if any(v.get('missing') for v in info['cities'].values()):print('::warning::Einzelne PDF-Abrufe nicht erfolgreich. Abdeckung je Kommune im Volltextbereich.')
 print('PDF-Index in MB:',round(sum(f.stat().st_size for f in out.iterdir())/1e6,2))
if __name__=='__main__':main()
