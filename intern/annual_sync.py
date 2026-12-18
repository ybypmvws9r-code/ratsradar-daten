"""Append unambiguous municipal core accounts, never overwrite a reviewed year."""
import hashlib, os, re, subprocess
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path
from urllib.parse import unquote
from annual import validate_annual, last_closed_year
from annual_sources import ACCOUNT, ALIASES, DOMAINS, discover, fetch, safe
from budget_history import indexes
import module_store
from investment import extract_investment

OTHER = re.compile('entwurf|zweckverband|eigenbetrieb|stadtwerke|gmbh|wasserver|abwasser|stiftung|verwaltungsverband|wohnungsbau|\\bgvv\\b',re.I)
NUMBER = re.compile(r'(?<![\d.])-?\d+(?:\.\d{3})*(?:,\d{2})?-?(?![\d,]|\.\d)')

def cents(s):
    return int(Decimal(s.strip('-').replace('.','').replace(',','.'))*100)*(-1 if '-' in s else 1)

def parse(city, url, sha, text):
    cover=' '.join(text.lower().split())[:10000]
    if not re.search(r'\b'+re.escape(city.lower())+r'\b',cover) or OTHER.search(cover[:300]):
        return
    pages=text.lower().split('\f')
    for index,page in enumerate(pages):
        header=' '.join(page[:1800].split())
        years=re.search(r'\b(20\d\d) (202[2-9]) \2\b',header)
        if not years or not all(s in header for s in ('gesamtergebnisrechnung','fortg','ansatz','vergleich')):
            continue
        year=int(years[2])
        if year>last_closed_year() or int(years[1])!=year-1 or not re.search(r'jahres(?:abschluss|rechnung).{0,55}?'+str(year),cover[:1200]):
            return
        rows={}
        for pos in range(index,min(index+3,len(pages))):
            lines=pages[pos].splitlines()
            for i,line in enumerate(lines):
                m=re.match(r'\s*(11|19|20)\s+=?\s*(.*)',line)
                if not m:continue
                label={11:'erträge',19:'aufwendungen',20:'ergebnis'}[int(m[1])]
                desc=' '.join(lines[i:i+3])
                if 'ordentlich' not in desc or label not in desc:continue
                nums=NUMBER.findall(re.sub(r'\([^)]*\)','',m[2]))
                if len(nums)<4 or m[1] in rows:return
                prior,plan,actual,delta=map(cents,nums[:4])
                if abs(actual-plan-delta)>(0 if ',' in nums[3] else 100):return
                rows[m[1]]=(plan,actual,pos+1)
            if len(rows)==3:break
        if list(rows)!=['11','19','20']:return
        plan,actual,refs=map(list,zip(*rows.values()))
        for values in (plan,actual):
            values[1]=abs(values[1])
            if min(values[:2])<=0 or abs(values[0]-values[1]-values[2])>(0 if any(x%100 for x in values) else 100):return
        record=dict(year=year,plan=plan,actual=actual,pages=refs,url=url,sha256=sha,updated=True,scan=False)
        investment=extract_investment(text,year)
        if investment:record['investment']=investment
        return record

def candidates(data,tmp):
    known={r['url'] for records in data.values() for r in records}
    def eligible(city,url,title):
        years=set(map(int,re.findall('202[2-9]',title)))
        return (city in DOMAINS and url not in known and safe(url) and ACCOUNT.search(title)
                and not OTHER.search(title) and (years & set(range(2022,last_closed_year()+1)))-{r['year'] for r in data.get(city,[])})
    with ThreadPoolExecutor(5) as pool:
        for city,count,docs in pool.map(discover,DOMAINS):
            if not count:print('Webseite nicht lesbar',city)
            for url,label in docs.items():
                if eligible(city,url,label+' '+unquote(url)):yield city,url
    for _,(refs,docs) in indexes(tmp,Path('public'),tmp/'ft'):
        for ids,_,url,count,_ in docs:
            for i in ids:
                city=ALIASES.get(refs[i][0],refs[i][0])
                if eligible(city,url,refs[i][3]):yield city,url

def inspect(item):
    city,url=item
    raw=fetch(url,True)
    if not raw.startswith(b'%PDF'):return city,None
    try:
        result=subprocess.run(['pdftotext','-layout','-l','110','-','-'],input=raw,capture_output=True,timeout=45)
    except subprocess.TimeoutExpired:return city,None
    if not result.returncode:
        return city,parse(city,url,hashlib.sha256(raw).hexdigest(),result.stdout.decode(errors='replace'))
    return city,None

def merge(data,results):
    groups=defaultdict(dict)
    for city,r in results:
        if r:groups[city,r['year']][r['sha256']]=r
    for (city,year),records in groups.items():
        if any(r['year']==year for r in data.get(city,[])):continue
        if len(records)!=1:
            print('Mehrere Fassungen',city,year)
            continue
        data.setdefault(city,[]).extend(records.values())
        data[city].sort(key=lambda r:r['year'])
        print('Neu',city,year)
    return validate_annual(data)

if __name__=='__main__':
    data=validate_annual(module_store.load('annual'))
    jobs=sorted(set(candidates(data,Path(os.environ['RUNNER_TEMP']))))
    print(len(jobs),'Dokumente zu prüfen')
    with ThreadPoolExecutor(4) as pool:
        merge(data,pool.map(inspect,jobs))
    module_store.write({'annual':data})
