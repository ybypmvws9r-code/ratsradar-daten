"""Public annual accounts from municipal finance pages and RatsRadar's PDF indexes."""
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urljoin,urlsplit,unquote,quote
from lxml import html
import json,re,subprocess
from budget_history import sites, safe

ALIASES={'Dettingen u.T.':'Dettingen unter Teck','Neuhausen a.d.F.':'Neuhausen auf den Fildern','Weilheim a. d. Teck':'Weilheim an der Teck'}
DOMAINS={ALIASES.get(c,c):s+'.de' for c,s in sites.items()}
DOMAINS.update({'Aichtal':'aichtal.de','Wolfschlugen':'wolfschlugen.de','Notzingen':'notzingen.de',
 'Kirchheim unter Teck':'kirchheim-teck.de','Deizisau':'deizisau.de','Wendlingen am Neckar':'wendlingen.de',
 'Ostfildern':'ostfildern.de','Baltmannsweiler':'baltmannsweiler.de','Dettingen unter Teck':'dettingen-teck.de',
 'Reichenbach an der Fils':'reichenbach-fils.de','Hochdorf':'hochdorf.de'})
ACCOUNT=re.compile(r'jahres[-_ ]?(?:abschl|rechnung)|rechenschaftsbericht|gesamtergebnisrechnung|(?:^|[/ _-])ja[_ -]?20[2-3]',re.I)
FINANCE=re.compile('finanz|haushalt|kaemmerei|kämmerei|bekanntmachungen|satzungen|sitemap',re.I)

def fetch(url,pdf=False):
    if not safe(url):return b''
    r=subprocess.run(['curl','-fsSL','--proto','=https','--max-redirs','4','--max-time','55' if pdf else '12',
        '--max-filesize','75000000' if pdf else '5000000',url],capture_output=True)
    return r.stdout if not r.returncode else b''

def discover(city):
    try:return crawl(city)
    except (ValueError,UnicodeError):return city,0,{}

def crawl(city):
    host=DOMAINS[city]
    base='https://www.'+host+'/'
    todo={base:0,base+'sitemap.xml':1}
    if city in ('Aichwald','Schlaitdorf','Esslingen am Neckar','Filderstadt','Notzingen','Deizisau','Denkendorf'):
        todo[base+{'Filderstadt':'start.html','Denkendorf':'startseite'}.get(city,'start')]=0
    visited=set()
    docs={}
    read=0
    while todo and len(visited)<15:
        url=min(todo,key=todo.get)
        del todo[url]
        visited.add(url)
        raw=fetch(url)
        if not raw or raw.startswith(b'%PDF'):continue
        try:tree=html.fromstring(raw)
        except (ValueError,TypeError,html.etree.ParserError):continue
        read+=1
        for a in tree.xpath('//a[@href]|//loc'):
            label=' '.join(a.text_content().split())
            u=quote(urljoin(url,a.get('href',label)).split('#')[0],safe=":/?%&=+;,@!$()-_.~")
            h=urlsplit(u).hostname or ''
            if not (h==host or h.endswith('.'+host)) or u in visited or not safe(u):continue
            desc=unquote(u)+' '+label
            annual=ACCOUNT.search(desc)
            if re.search(r'\.pdf\b|download|/get/documents|/get/params',u,re.I):
                if annual or (ACCOUNT.search(unquote(url)) and re.search('202[2-9]',desc)):
                    docs[u]=label[:200]
            elif annual or FINANCE.search(desc):
                todo[u]=2 if annual else 3 if re.search('haushalt|finanzen|kaemmerei|kämmerei',desc,re.I) else 4
    return city,read,docs

if __name__=='__main__':
    with ThreadPoolExecutor(10) as pool:
        for record in pool.map(discover,DOMAINS):print(json.dumps(record),flush=True)
