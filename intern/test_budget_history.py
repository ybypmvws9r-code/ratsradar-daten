import json,unittest
from budget_history import ROOT,TOPICS,towns,YEARS,safe,special

class BudgetHistoryTest(unittest.TestCase):
 def test_scope_and_sources(self):
  self.assertEqual(len(set(towns)),33)
  seen=set()
  for city,docs in json.loads((ROOT/'budget_history.json').read_text()).items():
   self.assertIn(city,towns)
   for doc in docs:
    self.assertTrue(safe(doc['url']))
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

if __name__=='__main__':unittest.main()
