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
if __name__=='__main__':unittest.main()
