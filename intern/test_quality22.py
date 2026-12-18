import json
from pathlib import Path
import subprocess
import unittest

from quality22 import check_finance, check_trends

ROOT = Path(__file__).parent


class QualityTests(unittest.TestCase):
    def setUp(self):
        self.debt = json.loads((ROOT/'debt.json').read_text())

    def test_finance(self):
        check_finance(self.debt)
        for field in ('debt','levy'):
            row = self.debt['cities']['Köngen'][field]
            row[-1] += 1
            with self.assertRaises(ValueError):
                check_finance(self.debt)
            row[-1] -= 1

    def test_evidence(self):
        self.debt['cities']['Plochingen']['creditSources'][0] = None
        with self.assertRaises(ValueError):
            check_finance(self.debt)

    def test_fixed_group(self):
        years = list(range(2022,2027))
        rows = [[c,'TOP','','',y] for y in years for c in 'AB']
        rows.append(['C','TOP','','',2026])
        stats = [[2]*5,['A','B'],[['Test',[0],[1,0,0,0,0],[1,0,0,0,0]]]]
        check_trends(rows,years,stats)
        stats[2][0][1] = [10]
        with self.assertRaises(ValueError):
            check_trends(rows,years,stats)
        with self.assertRaises(ValueError):
            check_trends(rows,years[:-1],stats)

    def test_shared_document(self):
        js = (ROOT/'public/ratsradar/rr/search.js').read_text().split('const rrStops')[0]
        subprocess.run(['node','-e',js+"""
const assert=require('node:assert/strict')
const ref=['Altenriet','TOP','Vorlage','GR',2026,'https://example.org/shared']
const rows=['20.10.','03.11.'].map(day=>[...ref,null,null,day])
const match=rrDatedLinks(rows)
assert.deepEqual(match([ref,ref],[[[0,1],'',ref[5]]]),[rows])
assert.deepEqual(match([ref],[[[0],'','other']]),[[]])
assert.deepEqual(match([rows[1]],[[[0],'','other']]),[[rows[1]]])
"""],check=True)


if __name__ == '__main__':
    unittest.main()
