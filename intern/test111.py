import gzip,json,os,tempfile,unittest
from pathlib import Path
from cryptography.exceptions import InvalidTag
from protected_db import AESGCM,schedule,read_schedule,require
from pdf_sql import build,verified

class SqlTests(unittest.TestCase):
    def test_calendar(self):
        rows={'Altbach':{'sessions':[dict(url='https://example.org/meeting/8',
            day='2026-12-01',items=[['1','Haushalt']],resolutions={'1':'beschlossen'})]}}
        key=AESGCM(os.urandom(32))
        context=b'schedule'
        nonce=os.urandom(12)
        old=nonce+key.encrypt(nonce,gzip.compress(json.dumps(rows).encode()),context)
        self.assertEqual(read_schedule(old,key,context),rows)
        data=schedule(rows,key,context)
        self.assertEqual(read_schedule(data,key,context),rows)
        with self.assertRaises(InvalidTag):
            read_schedule(data,AESGCM(os.urandom(32)),context)
    def test_search(self):
        meta=dict(year=2025,docs=1,rows=1,terms=2,records='records.bin',vocabulary='terms.bin',blocks=['hits.bin'])
        def encode(v):return gzip.compress(json.dumps(v).encode())
        parts={'records.bin':encode([[['Altbach']],[[[0],'Anlage','https://example.org',2,'']]]),
               'terms.bin':encode(['schule','kita']),'hits.bin':encode([[1,2],[2]])}
        db=build(meta,parts)
        self.assertEqual(db.execute("select rowid from page_terms where page_terms match 'schule AND kita'").fetchall(),[(2,)])
        db.close()
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'index.enc'
            key=os.urandom(32)
            self.assertEqual(verified(2025,key,meta,parts,path),parts)
            original=path.read_bytes()
            self.assertEqual(verified(2025,key,meta,parts,path),parts)
            self.assertEqual(original,path.read_bytes())
            with self.assertRaises(ValueError):
                verified(2025,key,meta,dict(parts,**{'hits.bin':encode([[1,3],[2]])}),path)
            self.assertEqual(original,path.read_bytes())
            path.write_bytes(original[:-1])
            with self.assertRaises(InvalidTag):
                verified(2025,key,meta,parts,path)

if __name__=='__main__':unittest.main()
