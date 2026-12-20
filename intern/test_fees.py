import json
import unittest
from pathlib import Path

class Fees(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path(__file__).with_name('fees.json').read_text())

    def test_coverage(self):
        names = json.loads(Path(__file__).with_name('debt.json').read_text())['cities']
        self.assertEqual(len(names),44)
        for year in range(2016,2027):
            rows = self.data[str(year)]
            self.assertEqual(rows.keys(),names.keys())
            for w,s,r,g,a in rows.values():
                self.assertTrue(all(type(v) is int and v >= 0 for v in (w,s,r,g,a)))
                self.assertLessEqual(a,g)

    def test_tariffs(self):
        rows = self.data['2026']
        self.assertEqual(rows['Großbettlingen'], [278,387,55,1284,0])
        self.assertEqual(rows['Plochingen'][4],4260)
        self.assertEqual(rows['Schlaitdorf'][4],6000)
