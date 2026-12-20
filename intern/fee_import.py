"""Rebuild fees.json from GENESIS BW 32271-0007 Flat File CSV, all years."""
import csv
import json
import sys
from pathlib import Path
from decimal import Decimal

ROOT = Path(__file__).parent

def extract(path):
    data = {}
    names = set(json.loads((ROOT/'debt.json').read_text())['cities'])
    with open(path, encoding='latin1', newline='') as f:
        for r in csv.DictReader(f, delimiter=';'):
            ags = r['1_variable_attribute_code']
            if not ags.startswith('08116'):
                continue
            if r['statistics_code'] != '32271':
                raise ValueError('Falsche Erhebung')
            town = r['1_variable_attribute_label'].split(',')[0]
            key = r['value_variable_code'] + r['2_variable_attribute_code']
            row = data.setdefault(r['time'], {}).setdefault(town, {})
            if key in row or town not in names:
                raise ValueError((ags, town, key))
            # GENESIS "-" means exactly zero, including no fixed charge.
            v = Decimal(r['value'].replace(',', '.')) if r['value'] != '-' else Decimal(0)
            if v < 0 or int(v*100) != v*100:
                raise ValueError(v)
            row[key] = int(v*100)
    if not set(map(str,range(2016,2027))) <= data.keys():
        raise ValueError('Unvollständige Zeitreihe')
    for year, towns in data.items():
        if towns.keys() != names:
            raise ValueError(year)
        for town, d in towns.items():
            if d['EGABW'] or d['JGGEB'] != d['JGGEBTRINKWASSER'] + d['JGGEBABWASSER']:
                raise ValueError((town, year))
            towns[town] = [d[k] for k in ('TRIPREIS','GABWG','NGABW','JGGEB','JGGEBABWASSER')]
    return data

if __name__ == '__main__':
    (ROOT/'fees.json').write_text(json.dumps(extract(sys.argv[1]),ensure_ascii=False,sort_keys=True)+'\n')
