"""Public Verband sources. Keep only titles, links and privacy-filtered word sets."""
import concurrent.futures as cf
import datetime as dt
import re
import subprocess
import tempfile
import time
from urllib.parse import urljoin, urldefrag, urlsplit, quote
from lxml import html, etree
from calendar_sync import today, text
from privacy import excluded, tokens

BASE='https://www.region-stuttgart.org'
RIS='https://region-stuttgart.ratsinfomanagement.net'
WIND=BASE+'/de/bereiche-aufgaben/regionalplanung/wind/'
NEWS='/de/informationen-downloads/news/detail/'

def clean(base,href):
    u=urldefrag(urljoin(base,href))[0]
    if not u.startswith((BASE+'/',RIS+'/')) or urlsplit(u).netloc!=urlsplit(base).netloc:
        return ''
    return quote(u,safe=':/?&=+%.,_~-;()')

def download(u,output=subprocess.PIPE):
    if not u.startswith((BASE+'/',RIS+'/')): raise ValueError('source')
    pdf=output is not subprocess.PIPE
    return subprocess.run(['curl','-gfs','--proto','=https','--max-time','600' if pdf else '24',
        '--max-filesize',str(810000000 if pdf else 4000000),u],stdout=output,check=True).stdout

def sitemap(u):
    return etree.fromstring(download(u),etree.XMLParser(resolve_entities=False,no_network=True))

def catalog():
    root=BASE+'/de/sitemap.xml'
    found={}
    for loc in sitemap(root).findall('./{*}sitemap/{*}loc'):
        for node in sitemap(clean(root,loc.text)).findall('./{*}url'):
            u=clean(BASE,node.findtext('{*}loc'))
            path=urlsplit(u).path
            if (path.startswith(NEWS) and path!=NEWS) or re.search('/(regionalplanung|regionalverkehrsplan|landschaftsplanung|bekanntmachungen|regionalversammlung|beteiligungsverfahren)/',path):
                found[u]=node.findtext('{*}lastmod','')
    if not any('/regionalplanung/' in u for u in found) or not any(NEWS in u for u in found):raise ValueError('incomplete sitemap')
    return found

def article(u,stamp):
    doc=html.fromstring(download(u).decode('utf8','replace'))
    main=doc.xpath('//main')[0]
    title=text((main.xpath('.//h1') or doc.xpath('//title'))[0]).removeprefix('Verband Region Stuttgart: ')
    dates=main.xpath('.//time[@itemprop="datePublished"]/@datetime')
    day=dt.date.fromisoformat(dates[0][:10]).isoformat() if dates else ''
    if NEWS in u and not day:raise ValueError('missing publication date')
    kind='Verbandsmeldung' if NEWS in u else 'Bekanntmachungen' if '/bekanntmachungen/' in u else 'Verbandsseite'
    body=' '.join(text(p) for p in main.xpath('.//p|.//h2|.//h3'))
    if excluded(title):raise ValueError('excluded')
    links={}
    for a in main.xpath('.//a[@href]'):
        link=clean(u,a.get('href'))
        if link.lower().split('?')[0].endswith('.pdf') and not excluded(text(a)):
            links[link]=text(a)[:220] or title
    note=''
    if u==WIND and 'Satzungsbeschluss vom 03.12.2025' in body:
        day='2025-12-03'
        kind='Planungsverfahren · Datum des Satzungsbeschlusses'
        if 'erneute Beschlussfassung' in body:note='Laut Verband sind Nacharbeiten und eine erneute Beschlussfassung erforderlich.'
    return dict(title=title,day=day,type=kind,note=note,stamp=stamp,checked=today,links=links,
                words=[] if excluded(body) else sorted(tokens(body))[:3000])

def pdf_index(u,session=None):
    # Stream maps into an anonymous temporary file. Never put PDF bytes in SQLite.
    with tempfile.TemporaryFile(buffering=0) as document:
        download(u,document)
        document.seek(0)
        if document.read(4)!=b'%PDF':raise ValueError('not pdf')
        document.seek(0)
        data=subprocess.run(['pdftotext',*(['-layout'] if session else []),'-enc','UTF-8','-','-'],
                            stdin=document,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
                            timeout=150,check=True).stdout.decode('utf8','replace')
    if excluded(data):return dict(status='excluded',pages=[])
    pages=[' '.join(sorted(tokens(p))) for p in data.removesuffix('\f').split('\f')]
    result=dict(status='ok' if any(pages) else 'empty',pages=pages)
    if session:
        from calendar_sync import protocol_facts
        result['facts']=protocol_facts(session,data)
    return result

def batch(keys,fn,seconds):
    deadline=time.monotonic()+seconds
    def process(key):
        if time.monotonic()>=deadline:return None
        try:return fn(key)
        except Exception:return False
    with cf.ThreadPoolExecutor(3) as pool:
        return dict(zip(keys,pool.map(process,keys)))

def references(articles,sessions,previous):
    links={}
    def add(link,name,source,day,body=''):
        if not link.startswith((BASE+'/',RIS+'/')) or excluded(name):return
        # The 2011 IG Metall release points at an unrelated wind planning map.
        unclear='IG Metall' in name and 'Teilfortschreibung_Windkraft' in link
        if unclear:
            name='Kartendarstellung Windkraft · Zuordnung zur Quelle ungeklärt'
            day=''
        links.setdefault(link,[]).append(dict(title=name,source=source,day=day,body=body))
    for u,a in articles.items():
        for link,name in a['links'].items():
            add(link,name,u,a['day'] if a['type']=='Verbandsmeldung' else '')
    for s in sessions:
        for link,name in s.get('publicDocs',{}).items():
            add(link,name,s['url'],s['day'],s['body'])
    pdfs={}
    for u,refs in links.items():
        refs.sort(key=lambda r:(bool(r['body']),r['day']),reverse=True)
        p=dict(previous.get(u,{}),refs=refs,**refs[0])
        if p.get('pages') and isinstance(p['pages'][0],list):
            p['pages']=[' '.join(page) for page in p['pages']]
        pdfs[u]=p
    return pdfs

def update(old,sessions,limit=180,seconds=105):
    listing=catalog()
    if len(listing)<old.get('total',0)*0.8:raise ValueError('catalog coverage dropped')
    articles={u:a for u,a in old.get('articles',{}).items() if u in listing}
    queue=[u for u in listing if u not in articles or articles[u]['stamp']!=listing[u] or
           (NEWS not in u and articles[u]['checked']<today)]
    queue.sort(key=lambda u:listing[u],reverse=True)
    queue.sort(key=lambda u:(u in old.get('failed',[]),u!=WIND,NEWS in u and u not in articles))
    failed=set(old.get('failed',[])).intersection(listing)
    changed=set()
    for u,r in batch(queue[:limit],lambda u:article(u,listing[u]),seconds).items():
        if r:
            if u in articles and articles[u]['stamp']!=r['stamp']:changed.update(r['links'])
            articles[u]=r
            failed.discard(u)
        elif r is False:failed.add(u)
    pdfs=references(articles,sessions,old.get('pdfs',{}))
    cutoff=(dt.date.fromisoformat(today)-dt.timedelta(days=30)).isoformat()
    for u in changed.intersection(pdfs):
        pdfs[u]['pending']=True
    todo=[u for u,p in pdfs.items() if p.get('pending') or p.get('checked','')<cutoff or p.get('failed')]
    todo.sort(key=lambda u:(not pdfs[u]['body'],not pdfs[u].get('pending'),pdfs[u].get('attempt',''),
        not re.search('Textteil_und_Begruendung|Landkreise_-_ES|Darstellung_der_Vorranggebiete',u),u))
    protocols={s['protocol']:s for s in sessions if s.get('protocol')}
    for u,r in batch(todo[:limit],lambda u:pdf_index(u,protocols.get(u)),seconds).items():
        if r is None:continue
        p=pdfs[u]
        p.pop('pending',None)
        p.update(attempt=today,failed=not r)
        if r:
            p.pop('facts',None)
            p.update(**r,checked=today)
    for u,s in protocols.items():
        s['facts']=pdfs.get(u,{}).get('facts',{})
    if failed or any(p.get('failed') for p in pdfs.values()):
        print('::warning::Region Stuttgart – Abruf offen für',len(failed),'Seiten und',
              sum(bool(p.get('failed')) for p in pdfs.values()),'PDFs',flush=True)
    print('Region',len(articles),'von',len(listing),'Seiten,',sum(p.get('status')=='ok' for p in pdfs.values()),'von',len(pdfs),'PDFs lesbar',flush=True)
    return dict(articles=articles,pdfs=pdfs,failed=sorted(failed),total=len(listing),checked=today)

def pack_calendar(calendar):
    """Compress the public search index only in the encrypted app export."""
    import base64,gzip,json
    region=calendar.get('_extra',{}).get('Region Stuttgart',{})
    index=region.pop('index',None)
    if index:
        raw=json.dumps(index,ensure_ascii=False,separators=(',',':')).encode()
        region['packedIndex']=base64.b64encode(gzip.compress(raw,compresslevel=5,mtime=0)).decode()
    return calendar
