"""Offline regression tests for the shared search and year boundary."""
import json, tempfile, subprocess, unittest
from pathlib import Path
from unittest.mock import patch
import catalog
class YearChange(unittest.TestCase):
 def test_window(self):
  with tempfile.TemporaryDirectory() as tmp:
   p=Path(tmp)
   (p/'index.json').write_text('{"files":[{"file":"sample.json"}]}')
   (p/'sample.json').write_text(json.dumps([['Teststadt','Vorlage','','Test',y,'https://example.org/'] for y in range(2025,2029)]))
   for year in [2026,2027]:
    with patch.object(catalog,'current_year',return_value=year):
     self.assertEqual([r[4] for r in catalog.rows_of(tmp) if r[0]=='Teststadt'],list(range(2026,year+1)))
 def test_repeated_agenda(self):
  script=Path(__file__).with_name('coverage.js').read_text()+"""
const assert=require('node:assert')
const rows=[],idx={years:[2026]}
const m={day:'2027-01-02',body:'Ausschuss',url:'https://example.org/a',items:[['1','Ganztagsschule',true,'https://example.org/1',null,'2027/12']]}
const cal={Teststadt:{sessions:[m,{...m,body:'Gemeinderat',day:'2027-01-08'}]}}
rrCombine(rows,idx,cal)
rrCombine(rows,idx,cal)
assert.deepEqual(idx.years,[2026,2027])
assert.equal(rows.length,1)
assert.equal(cal.Teststadt.sessions.length,2)
"""
  subprocess.run(['node','-e',script],check=True)
class Quality(unittest.TestCase):
 def test_gate(self):
  import daily, datetime
  now=datetime.datetime.fromisoformat('2026-12-18T07:37:00+01:00')
  last={'completed':'2026-12-18T03:17:00+00:00'}
  self.assertFalse(daily.needed('schedule',last,now))
  self.assertTrue(daily.needed('schedule',dict(last,retry=True),now))
  self.assertTrue(daily.needed('schedule',last,now+datetime.timedelta(days=1)))
  self.assertTrue(daily.needed('workflow_dispatch',last,now))
 def test_review(self):
  import daily
  report=daily.review({'files':[{'city':'A','error':'2026-12-17'}]},
   {'cities':{'B':{'rows':5,'covered':0},'C':{'missing':1}}},
   {'D':{'fetchFailed':True,'sessions':[]},'E':{'sessions':[{'fetchFailed':True}]},
    '_extra':{'Blatt F':{'error':'2026-12-17'}}},
   [{'name':'G','syncFailed':True}],{'H':{'syncFailed':True}})
  self.assertEqual(set(report['errors']),set('ACDEFGH'))
  self.assertEqual(set(report['gaps']),{'B'})
 def test_public_status(self):
  import daily,json,os
  with patch.dict(os.environ,RR_LAST='null',RR_FULL='true',GITHUB_RUN_ID='12',GITHUB_STEP_SUMMARY=''):
   with patch.object(Path,'write_text') as write, patch('builtins.print'):
    daily.stamp({'errors':{'A':['RIS']},'gaps':{}})
    self.assertEqual(json.loads(write.call_args.args[0]).keys(),{'run','completed','retry'})
    self.assertTrue(json.loads(write.call_args.args[0])['retry'])
    daily.stamp({'errors':{},'gaps':{'B':'0 von 5'}})
    self.assertFalse(json.loads(write.call_args.args[0])['retry'])
if __name__=='__main__':unittest.main()
