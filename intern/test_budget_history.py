import module_store
import json,unittest
from budget_history import ROOT,TOPICS,towns,YEARS,safe,special

class BudgetHistoryTest(unittest.TestCase):
 def test_scope_and_sources(self):
  self.assertEqual(len(set(towns)),33)
  seen=set()
  for city,docs in module_store.load('budget_history').items():
   self.assertIn(city,towns)
   for doc in docs:
    if doc['url']:self.assertTrue(safe(doc['url']))
    else:self.assertRegex(doc['digest'],r'^[a-f0-9]{64}$')
    self.assertIn(doc['year'],YEARS)
    for k,(amount,page) in doc['values'].items():
     key=city,doc['year'],k
     self.assertNotIn(key,seen)
     seen.add(key)
     self.assertIn(k,TOPICS)
     self.assertTrue(type(amount) is int and amount>=0 and type(page) is int and page>0)

 def test_columns(self):
  page="""Haushaltsplan 2024
1260 Brandschutz
Teilergebnishaushalt Ergebnis Ansatz Ansatz Planung
2022 2023 2024 2025 2026 2027
11 = Erträge 10 20 30 40 50 60
19 = Aufwand -20 -40 -60 -80 -100 -120
20 = Ergebnis -10 -20 -30 -40 -50 -60"""
  text='\f'.join(page.replace('1260',k) for k in list(TOPICS)[:6])
  read=lambda s:special('Neckartenzlingen',s,2024)
  self.assertEqual(set(read(text)),{2023,2024})
  self.assertEqual(next(iter(read(text)[2024].values())),[60,1])
  self.assertNotIn(2024,read(text.replace('-60 -80','-70 -80')))
  self.assertFalse(read(text.replace('Ansatz Ansatz','Ansatz Planung')))
  self.assertFalse(read(text+'\f'+text))

 def test_double_budget(self):
  text="""TH02 Teilhaushalt 2
3650 Tageseinrichtungen für Kinder
Teilergebnishaushalt Ergebnis Ansatz Ansatz Ansatz Finanzplanung
2023 2024 2025 2026 2027 2028 2029
11 = Erträge 1 2 3 4 5 6 7
19 = Aufwand -10 -20 -30 -40 -50 -60 -70
20 = Ergebnis -9 -18 -27 -36 -45 -54 -63"""
  text='\f'.join(text.replace('3650',k) for k in list(TOPICS)[:6])
  got=special('Leinfelden-Echterdingen',text,2025)
  self.assertEqual(list(got),[2024,2025,2026])
  self.assertEqual(next(iter(got[2026].values()))[0],40)
  self.assertFalse(special('Leinfelden-Echterdingen',text.replace('Tageseinrichtungen','Kostenstelle'),2025))

 def test_manual_rows(self):
  from budget_import import read_rows
  from tempfile import TemporaryDirectory
  from pathlib import Path
  with TemporaryDirectory() as d:
   f=Path(d)/'data.csv'
   f.write_text('Jahr;Produktgruppe;Euro;PDF-Seite\n2025;3650;45200;123\n')
   self.assertEqual(read_rows(f,123),{2025:{'3650':[45200,123]}})
   with self.assertRaises(ValueError):read_rows(f,122)

if __name__=='__main__':unittest.main()
