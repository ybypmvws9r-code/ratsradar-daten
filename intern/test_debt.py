"""Reconcile district annexes with all 44 municipalities, including the revised 2027 total."""
import json
from pathlib import Path
import unittest


class DebtTest(unittest.TestCase):
    def test_totals(self):
        data = json.loads(Path(__file__).with_name('debt.json').read_text())
        rows = list(data['cities'].values())
        self.assertEqual(len(rows), 44)
        self.assertEqual(len({r['id'] for r in rows}), 44)
        for r in rows + [data['county']]:
            self.assertTrue(r['id'].startswith('08116'))
            self.assertEqual(len(r['pop']), 4)
            self.assertTrue(all(x > 0 for x in r['pop']))
            self.assertEqual(len(r['debt']), 4)
            self.assertEqual(len(r['levy']), 6)
            self.assertIsNone(r['levy'][0])
        for r in rows:
            for j, rate in enumerate((.278,.315,.334),1):
                self.assertLessEqual(abs(r["taxBase"][j]*rate-r["levy"][j]),1)
        for i, total in enumerate([285919545, 308180003, 386566801, 457325472]):
            self.assertEqual(sum(r['debt'][i] for r in rows) + data['county']['debt'][i], total)
        for i in range(1, 6):
            expected = 373835996 if i == 5 else data['county']['levy'][i]
            self.assertEqual(sum(r['levy'][i] for r in rows), expected)
        self.assertEqual(data['county']['levy'][5], 370700200)

    def test_credit_sources(self):
        data = json.loads(Path(__file__).with_name('debt.json').read_text())
        rows = data['cities']
        for city, row in rows.items():
            if 'older' in row:
                self.assertNotIn('credit', row)
                self.assertTrue(row['older'][2].startswith('https://'))
            if 'credit' not in row:
                continue
            self.assertEqual(len(row['credit']), 2)
            for value, source in zip(row['credit'], row['creditSources'], strict=True):
                if value is None:
                    self.assertIsNone(source)
                    continue
                self.assertGreaterEqual(value, 0)
                url, label = source
                self.assertTrue(url.startswith('https://') and label, city)
        self.assertEqual(rows['Altbach']['credit'], [1937400, 0])
        self.assertEqual(rows['Kirchheim unter Teck']['credit'], [0, 2000000])
        self.assertEqual(rows['Wendlingen am Neckar']['credit'], [0, None])
