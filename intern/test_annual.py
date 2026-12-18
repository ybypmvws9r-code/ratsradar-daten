import unittest
from annual import validate_annual
from module_store import load


class AnnualTests(unittest.TestCase):
    def setUp(self):
        self.data = load('annual')
        self.rows = self.data['Großbettlingen']

    def test_personnel_evidence(self):
        r = next(r for r in self.rows if r['year']==2023)
        self.assertEqual(r['staff'], [416483328,39])
        for bad in ([0,0],[-1,39],[r['actual'][1]+1,39]):
            r['staff'] = bad
            with self.assertRaises(ValueError):
                validate_annual(self.data)

    def test_investment_sources(self):
        inv = {r['year']: r['investment'] for r in self.rows}
        pair = [inv[2022], inv[2023]]
        self.assertEqual(round(100*sum(r['actual'] for r in pair)/sum(r['plan'] for r in pair),1),99.2)
        project = inv[2023]['projects'][0]
        self.assertEqual(project[1:4],[66500000,109742200,21])
        self.assertEqual(project[4],'Feuerwehrgerätehaus')
        project[3] = 0
        with self.assertRaises(ValueError):
            validate_annual(self.data)

    def test_coverage_and_values(self):
        validate_annual(self.data)
        self.assertGreaterEqual(len(self.data),16)
        self.assertTrue(set(range(2022,2026)) <= {r['year'] for r in self.rows})
        r = next(r for r in self.rows if r['year']==2025)
        self.assertEqual(r['actual'][1]-r['plan'][1],52452407)
        self.assertEqual(r['actual'][2]-r['plan'][2],144699425)
        self.assertEqual(r['pages'],[7,7,7])

    def test_investments(self):
        rows = [r for series in self.data.values() for r in series if 'investment' in r]
        self.assertGreaterEqual(len(rows),49)
        r = next(r for r in self.rows if r['year']==2025)['investment']
        self.assertEqual((r['plan'],r['actual'],r['operating']),(33900000,33350143,1372420862))
        self.assertEqual(r['pages'],[41,40])
        r['actual'] = -1
        with self.assertRaises(ValueError):
            validate_annual(self.data)

    def test_finance_columns(self):
        from investment import extract_investment
        text = """Gesamtfinanzrechnung Ergebnis Fortg. Ansatz Ergebnis Vergleich
        2023 2024 2024
        16 = Auszahlungen aus laufender Verwaltung 10.000- 12.000- 11.000- 1.000
        \f30 = Auszahlungen aus Investitionstätigkeit 2.000- 3.000- 4.500,50- 1.500,50-"""
        inv = extract_investment(text,2024)
        self.assertEqual(inv,dict(plan=300000,actual=450050,operating=1100000,pages=[2,1],updated=True))
        self.assertIsNone(extract_investment(text,2025))
        self.assertIsNone(extract_investment(text.replace('1.500,50','5.000'),2024))

    def test_duplicate(self):
        self.rows.append(self.rows[0])
        with self.assertRaises(ValueError):
            validate_annual(self.data)

    def test_sign_error(self):
        self.rows[0]['plan'][2] *= -1
        with self.assertRaises(ValueError):
            validate_annual(self.data)

    def test_missing_page(self):
        self.rows[0]['pages'][0] = 0
        with self.assertRaises(ValueError):
            validate_annual(self.data)


if __name__ == '__main__':
    unittest.main()
