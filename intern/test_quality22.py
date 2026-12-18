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

    def test_plan_review_requires_exact_match(self):
        from quality22 import reviewed_plans
        plan = dict(name='Denkendorf', url='https://invalid.example/', values={'5110':[265000,0,109,265000]})
        self.assertEqual(reviewed_plans([plan],{}), {})
        from unittest.mock import patch
        from quality22 import evidence_id
        key = evidence_id('Denkendorf','5110',2026,265000,plan['url'],109)
        with patch.object(Path,'read_text',return_value=json.dumps({key:[109,'sha','']})):
            self.assertIn('Denkendorf',reviewed_plans([plan],{}))
            for idx in (0,2):
                plan['values']['5110'][idx] += 1
                self.assertEqual(reviewed_plans([plan],{}),{})
                plan['values']['5110'][idx] -= 1

    def test_decision_priority(self):
        from quality22 import confirmed_plans
        rows = json.loads((ROOT/'plan_decisions.json').read_text())
        self.assertEqual(len({(r['city'],r['product'],r['year']) for r in rows}),10)
        for r in rows:
            k,y,n = r['product'],r['year'],r['city']
            values = {k:[r['amount']]}
            doc = {'url':r['source'],'values':values,'both':values}
            plan = dict(doc,name=n) if y==2025 else {'name':n,'year'+str(y-2000):doc}
            checked = {n:{k:{y:True}}}
            self.assertEqual(confirmed_plans([plan],checked),[r])
            self.assertEqual(confirmed_plans([plan],{}),[])
            values[k][0]+=1
            self.assertEqual(confirmed_plans([plan],checked),[])
            values[k][0]=r['prior']
            (plan if y==2025 else doc)['url']=r['priorUrl']
            with self.assertRaises(ValueError):
                confirmed_plans([plan],checked)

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
