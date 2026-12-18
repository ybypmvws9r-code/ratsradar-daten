import gzip,json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import fetch,indexer
from quality22 import check_trends
from annual_sync import parse
from test_annual_sync import TABLE
from supplement import local_sessions

class Release(unittest.TestCase):
    def test_rollover(self):
        y=list(range(2022,2028))
        check_trends([[c,'TOP','','',n] for n in y for c in 'AB'],y,[[2]*6,['A','B'],[['Test',[0,2,4,6,8,10],[1]*6,[1]*6]]])
        doc=TABLE.replace('2024','2026').replace('2023','2025')
        with patch('annual_sync.last_closed_year',return_value=2025):
            self.assertIsNone(parse('Altbach','url','sha',doc))
        with patch('annual_sync.last_closed_year',return_value=2026):
            self.assertEqual(parse('Altbach','url','sha',doc)['year'],2026)

    def test_report(self):
        with patch('supplement.today','2026-12-18'):
            s=local_sessions('Kohlberg',[['Kohlberg','Sitzungsbericht','','Gemeinderatssitzung',2026,'https://www.kohlberg.de/','','','2026-12-11']],{})
            self.assertIsNone(s[0]['items'])

    def test_same_document_two_origins(self):
        rows=[[c,'Vorlage','T1','Entwurf',2026,'https://'+c+'.de/a.pdf'] for c in ('ort1','ort2')]
        with tempfile.TemporaryDirectory() as name:
            folder=Path(name)
            with patch.object(fetch,'cache',folder),patch.object(indexer,'rows_of',return_value=rows),patch.object(indexer,'gazettes',return_value={}),patch.object(indexer,'county_scan'):
                for r in rows:fetch.path(r[5]).write_bytes(gzip.compress(json.dumps(['abc','Kreisumlage und Haushaltsantrag']).encode()))
                indexer.build(None,folder)
                info=json.loads((folder/'status.json').read_text())
                refs,docs=json.loads(gzip.decompress((folder/info['records']).read_bytes()))
                self.assertEqual(len(docs),2)
                for ids,_,url,*_ in docs:self.assertEqual(url,refs[ids[0]][5])

if __name__=='__main__':unittest.main()
