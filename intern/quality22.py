"""Release checks on the actual inputs to offline.py. Warnings are separate from stop conditions."""
import gzip
import json
from collections import Counter, defaultdict
from pathlib import Path


def require(condition, message):
    if not condition:
        raise ValueError('Qualitätsprüfung 2.2 · ' + message)


def check_trends(rows, years, analysis):
    totals, cities, terms = analysis
    require(len(years)>=5 and years==list(range(2022,years[-1]+1)), "Trendjahre unvollständig")
    groups = {y: Counter(r[0] for r in rows if r[4] == y and r[1] != 'Nur Tagesordnungstitel') for y in years}
    common = set.intersection(*(set(g) for g in groups.values()))
    require(len(common) >= 2 and sorted(common) == cities, 'Vergleichsgruppe inkonsistent')
    require(totals == [sum(g[c] for c in common) for g in groups.values()] and min(totals) > 0, 'Bezugsgrößen stimmen nicht')
    require(terms and len({t[0] for t in terms}) == len(terms), 'Begriffe fehlen oder sind doppelt')
    for word, ids, counts, reach in terms:
        require(len(ids) == len(set(ids)) and all(type(i) is int and 0 <= i < len(rows) for i in ids), 'Trendverweise')
        hits = defaultdict(Counter)
        for i in ids:
            r = rows[i]
            require(r[0] in common and r[4] in groups and r[1] != 'Nur Tagesordnungstitel', 'Treffer außerhalb der Gruppe')
            hits[r[4]][r[0]] += 1
        require(counts == [sum(hits[y].values()) for y in years] and reach == [len(hits[y]) for y in years], 'Trefferzahlen · '+word)
    return dict(places=len(common), terms=len(terms), totals=totals, years=years)


def check_finance(debt):
    rows = list(debt['cities'].values())
    county = debt['county']
    require(len(rows) == len({r['id'] for r in rows}) == 44, 'Kommunen im Kreis')
    for r in [county]+rows:
        require(len(r['debt']) == len(r['pop']) == 4 and len(r['levy']) == 6, 'Jahresabdeckung')
        require(all(type(v) is int and v >= 0 for v in r['debt']+r['levy'][1:]) and min(r['pop']) > 0, 'Ungültiger Finanzwert')
        if 'credit' in r:
            require(len(r['credit']) == len(r['creditSources']) == 2, 'Kreditjahre')
            for v, source in zip(r['credit'], r['creditSources']):
                require((v is None and source is None) or (type(v) is int and v >= 0 and source and source[0].startswith('https://') and source[1]), 'Kreditansatz ohne Quelle')
    for i, total in enumerate([285919545,308180003,386566801,457325472]):
        require(sum(r['debt'][i] for r in rows)+county['debt'][i] == total, 'Destatis · '+str(2022+i))
    for i, total in enumerate([251464270,323432499,366532870,375734112,373835996],1):
        require(sum(r['levy'][i] for r in rows) == total, 'Kreisumlage · '+str(2022+i))
        require(county['levy'][i] == (370700200 if i == 5 else total), 'Kreisvorlage')
    return [sum(r.get('credit',[None,None])[i] is not None for r in rows) for i in range(2)]


def validate(src, ft, index, info, module):
    rows = []
    for city in index['files']:
        chunk = json.loads((src/city['file']).read_bytes())
        require(len(chunk)==city['count'] and all(r[0]==city['city'] for r in chunk), 'Ortszuordnung')
        rows.extend(chunk)
    require(len({tuple(r) for r in rows}) == len(rows), 'Doppelte Einträge')
    stats = json.loads((src/index['analysis']['file']).read_bytes())[0]
    report = check_trends(rows,index['comparison'],stats)
    report['credits'] = check_finance(json.loads(Path(__file__).with_name('debt.json').read_text()))
    plans = json.loads(module('budget.json'))
    history = json.loads(module('budget_history.json'))
    require(len(plans)==len({r['name'] for r in plans}) and plans and history, 'Haushaltsbestand fehlt oder ist doppelt')
    for plan in plans:
        require(plan['total']>0 and plan['pop']>0,'Fehlende Bezugsgröße')
        for k,(cost,income,page,net) in plan['values'].items():
            require(0<=cost<=plan['total'] and page>0 and income>=0, 'Ungültige Produktgruppe '+k)
        for k,(before,after,page) in plan.get('both',{}).items():
            require(before>=0 and plan['values'][k][::2]==[after,page], 'Planvergleich weicht ab')
    for docs in history.values():
        for doc in docs:
            require(all(v[0]>=0 and v[1]>0 for v in doc['values'].values()), 'Archivwert oder Belegseite ungültig')
    refs, docs = json.loads(gzip.decompress((ft/info['records']).read_bytes()))
    require(len(refs)==info['rows'] and len(docs)==info['docs'] and docs, 'PDF-Bestand unvollständig')
    for ids,_,url,pages,*rest in docs:
        require(ids and pages>0 and all(0<=i<len(refs) for i in ids), 'PDF-Verweis ungültig')
    report.update(entries=len(rows),pdfs=len(docs))
    print('Qualitätsprüfung 2.2 bestanden',report)
    return report


def evidence_id(city, product, year, value, url, page):
    import hashlib
    return hashlib.sha256(json.dumps([city, product, year, value, url, page]).encode()).hexdigest()


def reviewed_plans(plans, history):
    """Match only the exact figures and citations in the reviewed PDF editions."""
    audit = json.loads(Path(__file__).with_name('plan_checks.json').read_text())
    matches = {}
    extra = sorted(set(history)-{d["name"] for d in plans})
    for d in plans + [{"name":n} for n in extra]:
        name = d['name']
        for year in range(2022, 2027):
            primary = d if year >= 2025 else d.get('year'+str(year-2000)) or {}
            seen = set()
            for doc in [primary]+[h for h in history.get(name, []) if h['year']==year]:
                field = 'both' if year==2025 and doc is d else 'values'
                for k, row in doc.get(field, {}).items():
                    if k in seen:
                        continue
                    seen.add(k)
                    page = row[2 if doc is d else 1]
                    key = evidence_id(name,k,year,row[0],doc['url'],page)
                    if key in audit:
                        matches.setdefault(name,{}).setdefault(k,{})[year] = [doc['url'],*audit[key]]
    return matches


def confirmed_plans(plans, checked):
    decisions = json.loads(Path(__file__).with_name('plan_decisions.json').read_text())
    result = []
    for decision in decisions:
        name, k, year = (decision[field] for field in ('city','product','year'))
        d = next((p for p in plans if p['name']==name), None)
        if not d:
            continue
        doc = d if year==2025 else d.get('year'+str(year-2000)) or {}
        row = doc.get('both' if year==2025 else 'values',{}).get(k)
        if not row:
            continue
        require(not (doc['url']==decision['priorUrl'] and row[0]==decision['prior']),
                'Ältere Haushaltsfassung statt geprüftem Ansatz · '+name+' '+k)
        if row[0]!=decision['amount'] or doc['url']!=decision['source']:
            continue
        if not checked.get(name,{}).get(k,{}).get(year):
            continue
        previous = d.get('original25') if year==2025 else doc.get('alternate' if year==2024 else 'alternative')
        if previous and k in previous['values']:
            old = previous['values'][k]
            if old[0]!=decision['prior'] or previous['url']!=decision['priorUrl']:
                continue
        result.append(decision)
    return result
