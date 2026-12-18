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
        for i, total in enumerate([285919545, 308180003, 386566801, 457325472]):
            self.assertEqual(sum(r['debt'][i] for r in rows) + data['county']['debt'][i], total)
        for i in range(1, 6):
            expected = 373835996 if i == 5 else data['county']['levy'][i]
            self.assertEqual(sum(r['levy'][i] for r in rows), expected)
        self.assertEqual(data['county']['levy'][5], 370700200)
