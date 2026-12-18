"""Compare SQL links, source coverage and all displayed budget amounts."""
import collections,json
from migrate import HERE,AGS,export,require

def audit(c):
    run=c.execute('SELECT max(id) FROM runs').fetchone()[0]
    files=export(c,run)
    def read(name):
        return json.loads(files[name+'.json'])
    expected=sum(len(json.loads(b)[1]) for f,b in files.items() if f.startswith('pdf/records-'))
    count=c.execute('SELECT count(DISTINCT document_id) FROM document_agenda').fetchone()[0]
    require(count==expected,'Dokumente ohne eindeutige oder gemeinsam belegte Zuordnung')
    groups=sum(json.loads((HERE/'groups.json').read_text()).values(),[])
    hist=read('intern/budget_history')
    base={r['name']:r for r in read('intern/budget')}
    actual=collections.defaultdict(set)
    for row in c.execute('SELECT ags,year,product,euros,url,page FROM budget_values'):
        actual[row[:3]].add(row[3:])
    coverage={}
    for y in range(2022,2027):
        towns=set()
        cells=0
        for town,ags in AGS.items():
            rec=base.get(town,{})
            source=rec if y>=2025 else rec.get('year'+str(y)[2:],{})
            values=source.get('both' if y==2025 else 'values',{})
            for code in groups:
                value=values.get(code)
                doc=source
                page=2 if y>=2025 else 1
                if not value:
                    doc=next((r for r in hist.get(town,[]) if r['year']==y and code in r['values']),None)
                    if not doc:
                        continue
                    value=doc['values'][code]
                    page=1
                require((value[0],doc['url'],value[page]) in actual[ags,y,code],'Planwert oder Beleg fehlt')
                cells+=1
                towns.add(town)
        coverage[y]=(len(towns),cells)
    print('Verknüpfte Dokumente',count,'Kommunen und Planwerte',coverage)
