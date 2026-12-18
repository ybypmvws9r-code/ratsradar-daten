import unittest
from annual import validate_annual
from module_store import load


class AnnualTests(unittest.TestCase):
    def setUp(self):
        self.data = load('annual')
        self.rows = self.data['Großbettlingen']

    def test_coverage_and_values(self):
        validate_annual(self.data)
        self.assertGreaterEqual(len(self.data),16)
        self.assertTrue(set(range(2022,2026)) <= {r['year'] for r in self.rows})
        r = next(r for r in self.rows if r['year']==2025)
        self.assertEqual(r['actual'][1]-r['plan'][1],52452407)
        self.assertEqual(r['actual'][2]-r['plan'][2],144699425)
        self.assertEqual(r['pages'],[7,7,7])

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
