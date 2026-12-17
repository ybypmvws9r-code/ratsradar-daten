"""Small synthetic archive. No network or production key required."""
import gzip,json,secrets,tempfile,unittest,struct
from pathlib import Path
from unittest.mock import patch
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from archive15 import aad,pack,seal
import indexer,fetch

class Archive(unittest.TestCase):
 def test_archive(self):
  with tempfile.TemporaryDirectory() as name:
   folder=Path(name)
   rows=[['Teststadt','Vorlage','T1','Entwurf',2025,'https://example.org/a.pdf']]
   with patch.object(fetch,'cache',folder),patch.object(indexer,'rows_of',return_value=rows),patch.object(indexer,'gazettes',return_value={}),patch.object(indexer,'county_scan'):
    fetch.path(rows[0][5]).write_bytes(gzip.compress(json.dumps(['abc','Kreisumlage und Haushaltsantrag\fWasserversorgung']).encode()))
    indexer.build(None,folder)
    raw=pack(folder,2025)
    size=struct.unpack('>I',raw[:4])[0]
    meta=json.loads(raw[4:4+size])
    def read(file):
     start,end=meta['offsets'][file]
     return json.loads(gzip.decompress(raw[4+size+start:4+size+end]))
    self.assertEqual(read(meta['records'])[0][0][4],2025)
    self.assertIn('kreisumlage',read(meta['vocabulary']))
    self.assertNotIn('pilot',meta)
    key=secrets.token_bytes(32)
    blob=seal(key,raw,2025)
    self.assertEqual(AESGCM(key).decrypt(blob[:12],blob[12:],aad(2025)),raw)
    with self.assertRaises(InvalidTag):AESGCM(key).decrypt(blob[:12],blob[12:],aad(2024))
    with self.assertRaises(ValueError):pack(folder,2024)
    meta['covered']=0
    (folder/'status.json').write_text(json.dumps(meta))
    with self.assertRaises(ValueError):pack(folder,2025)
if __name__=='__main__':unittest.main()
