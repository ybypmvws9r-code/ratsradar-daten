"""Checked core-budget comparisons. Values are signed integer cents, costs positive."""
import json
from datetime import datetime
from zoneinfo import ZoneInfo

def last_closed_year():
    return datetime.now(ZoneInfo("Europe/Berlin")).year-1
import re
from pathlib import Path
from urllib.parse import urlsplit


def validate_annual(data):
    cities = json.loads(Path(__file__).with_name('debt.json').read_text())['cities']
    seen = set()
    hashes = set()
    for city, records in data.items():
        if city not in cities or not records:
            raise ValueError('Unbekannte Kommune oder leere Abschlussreihe')
        for r in records:
            year = r['year']
            if type(year) is not int or not 2022 <= year <= last_closed_year() or (city, year) in seen:
                raise ValueError('Abschlussjahr fehlt oder ist doppelt')
            seen.add((city, year))
            url = urlsplit(r['url'])
            sha = r['sha256']
            if (not re.fullmatch('[a-f0-9]{64}',sha) or sha in hashes or url.scheme!='https'
                    or not url.hostname or url.username or url.fragment):
                raise ValueError('Ungültiger oder mehrfach zugeordneter Abschluss')
            hashes.add(sha)
            if 'staff' in r:
                cost, page = r['staff']
                if type(cost) is not int or not 0 <= cost <= r['actual'][1] or type(page) is not int or page < 1:
                    raise ValueError('Personalaufwand oder Belegseite ungültig')
            if 'investment' in r:
                inv=r['investment']
                if (not all(type(inv[k]) is int and 0<=inv[k]<10**14 for k in ('plan','actual','operating'))
                        or type(inv['updated']) is not bool or len(inv['pages'])!=2
                        or not all(type(p) is int and p>0 for p in inv['pages'])
                        or not re.fullmatch('[a-f0-9]{64}',inv.get('sha256',sha))):
                    raise ValueError('Ungültige Finanzrechnung · '+city+' '+str(year))
                def check_source(title,page,term):
                    if (type(page) is not int or page<1 or
                            not all(isinstance(v,str) and v.strip() for v in (title,term))):
                        raise ValueError('Unvollständiger Investitionsbeleg')
                if 'note' in inv:
                    check_source(*inv['note'])
                for title,planned,paid,page,term in inv.get('projects',[]):
                    check_source(title,page,term)
                    if not all(type(v) is int and 0<=v<10**14 for v in (planned,paid)):
                        raise ValueError('Ungültiger Maßnahmenbetrag')
            if len(r['pages'])!=3 or not all(type(p) is int and p>0 for p in r['pages']):
                raise ValueError('Belegseite fehlt')
            for key in ('plan','actual'):
                income,cost,result = r[key]
                if not all(type(x) is int and abs(x)<10**14 for x in r[key]) or min(income,cost)<=0:
                    raise ValueError('Ungültiger Betrag')
                # Whole-euro tables can differ by one euro after rounding.
                if abs(income-cost-result) > (100 if all(x%100==0 for x in r[key]) else 0):
                    raise ValueError('Ergebnis stimmt nicht · '+city+' '+str(year))
    if len(seen)<36:
        raise ValueError('Jahresabschlüsse unvollständig')
    return data
