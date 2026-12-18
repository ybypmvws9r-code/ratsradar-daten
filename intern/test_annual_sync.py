import unittest
from annual_sync import parse, merge, module_store

TABLE = """Gemeinde Altbach Jahresabschluss 2024
Gesamtergebnisrechnung Ergebnis Fortges. Ansatz Ergebnis Vergleich
2023 2024 2024
11 = Ordentliche Erträge 1.000 2.000 3.000,25 1.000,25
19 = Ordentliche Aufwendungen -1.000 -2.500 -2.900 -400
20 = Ordentliches Ergebnis 0 -500 100,25 600,25
"""

class SyncTests(unittest.TestCase):
    def read(self,text=TABLE):
        return parse('Altbach','https://www.altbach.de/test.pdf','f'*64,text)

    def test_signed(self):
        row=self.read()
        self.assertEqual(row['plan'],[200000,250000,-50000])
        self.assertEqual(row['actual'],[300025,290000,10025])

    def test_reject(self):
        for old,new in [('Altbach','Beuren'),('2023','2022'),('2024\nGesamt','2022\nGesamt'),
                        ('600,25','600,21'),('19 =','18 ='),('Gemeinde','Eigenbetrieb'),
                        ('100,25 600,25','101,25 601,25')]:
            self.assertIsNone(self.read(TABLE.replace(old,new)))

    def test_conflict_and_existing(self):
        data=module_store.load('annual')
        original=module_store.load('annual')
        row=self.read()
        if any(r['year']==2024 for r in data['Altbach']):
            data['Altbach']=[r for r in data['Altbach'] if r['year']!=2024]
            original['Altbach']=list(data['Altbach'])
        merge(data,[('Altbach',row),('Altbach',dict(row,sha256='e'*64)),
                    ('Großbettlingen',row)])
        self.assertEqual(data,original)
        merge(data,[('Altbach',row)])
        self.assertIn(row,data['Altbach'])

if __name__=="__main__":
    unittest.main()
