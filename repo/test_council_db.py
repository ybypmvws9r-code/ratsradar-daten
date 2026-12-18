import json
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import council_db
import update

class CouncilTest(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path=Path(tmp.name)/'councils.sqlite'
        shutil.copyfile(council_db.DB,self.path)
        self.sources,self.checks=council_db.snapshot(self.path)

    def test_archive(self):
        council_db.archive_export(self.path)
        for file,rows in self.sources.values():
            self.assertEqual(json.loads((self.path.parent/file.name).read_bytes()),rows)

    def test_rollback(self):
        before=self.path.read_bytes()
        cities=list(self.sources)
        self.sources[cities[0]][1][0][3]+=' neu'
        self.sources[cities[-1]][1].clear()
        with self.assertRaises(ValueError):
            council_db.save(self.sources,self.checks,self.path)
        self.assertEqual(before,self.path.read_bytes())

    def test_update(self):
        def fake(city,rows):
            if city=='Beuren':
                raise ValueError()
            return [rows[0][:3]+['Test']+rows[0][4:],*rows[1:]]
        with patch.object(update,'meetings',fake),patch.object(update,'snapshot',lambda:council_db.snapshot(self.path)),patch.object(update,'save',lambda a,b:council_db.save(a,b,self.path)),patch.object(update,'Path',lambda name:self.path.parent/name):
            self.assertEqual(update.update(['Altbach','Beuren']),['Beuren'])
        changed,status=council_db.snapshot(self.path)
        self.assertEqual(changed['Altbach'][1][0][3],'Test')
        self.assertEqual(changed['Beuren'],self.sources['Beuren'])
        self.assertIn('error',status['Beuren'])

if __name__=='__main__':
    unittest.main()
