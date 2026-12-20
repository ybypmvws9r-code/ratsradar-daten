import datetime as dt
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import kommone as k
import county_index as ci


class CountyTests(unittest.TestCase):
    def setUp(self):
        self.today = dt.date(2026, 12, 20)
        self.old = dict(date='2026-12-01', lists={'list':'A'}, failed=[],
                        sessions=[dict(id='s', groups=['A'], date='2026-11-01',
                                       items=[], docs={'pdf':'title'}, stamp='2026-12-01')],
                        dates={'pdf':'2026-12-01'}, pages={'pdf':[['schule']]})

    def test_outage_and_expired_pdf(self):
        client = Mock()
        client.get.side_effect = k.Missing('curl 35')
        result = k.refresh_county(client,self.old,self.today)
        self.assertEqual(result['sessions'],self.old['sessions'])
        self.assertEqual(result['pages'],self.old['pages'])
        self.assertEqual(result['dates'],self.old['dates'])
        self.assertEqual(result['stale'],1)
        self.assertEqual(len(ci.issues(result)),3)

    def test_removed_or_excluded(self):
        client = Mock()
        with patch.object(k,'scan',return_value=self.old.copy()):
            client.get.side_effect = k.Missing('HTTP 410')
            self.assertFalse(k.refresh_county(client,self.old,self.today)['pages'])
            client.get.side_effect = None
            with patch.object(k,'extract',return_value=[]):
                result=k.refresh_county(client,self.old,self.today)
                self.assertFalse(result['pages'])
                self.assertFalse(ci.issues(result))

    def test_authenticated_snapshot(self):
        with tempfile.TemporaryDirectory() as folder:
            target=Path(folder)/'kreis.enc'
            with patch.object(ci,'SOURCE',target):
                pw=b'unit-test-only'
                ci.save(self.old,pw,target)
                self.assertNotIn(b'schule',target.read_bytes())
                self.assertEqual(ci.prefer_snapshot(dict(self.old,failed=['A']),pw),self.old)
                with self.assertRaises(ValueError):
                    ci.save(dict(self.old,pdfFailed=1),pw,target)

    def test_retry(self):
        import daily, json, os
        today=dt.datetime.now(daily.BERLIN).date().isoformat()
        report={'errors':{'Landkreis Esslingen':['Listen']},'countyDate':today}
        with patch.dict(os.environ,RR_LAST='null',RR_FULL='true',GITHUB_RUN_ID='12',GITHUB_STEP_SUMMARY=''):
            with patch.object(Path,'write_text') as write:
                daily.stamp(report)
                status=json.loads(write.call_args.args[0])
                self.assertTrue(status['countyRetry'] and status['retry'])
                os.environ.update(RR_LAST=json.dumps(status),RR_FULL='false')
                report['errors']={'Andere':['RIS']}
                daily.stamp(report)
                self.assertTrue(json.loads(write.call_args.args[0])['retry'])
                report['errors']={}
                daily.stamp(report)
                result=json.loads(write.call_args.args[0])
                self.assertFalse(result['retry'])
                self.assertEqual(result['run'],12)

if __name__ == '__main__':
    unittest.main()
