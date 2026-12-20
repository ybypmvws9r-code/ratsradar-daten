from pathlib import Path
import tempfile
import unittest
from ical_export import prepare,event,serialize

CITY='Großbettlingen'
M=dict(day='2027-01-18',time='19:00',body='Gemeinderat',place='Rathaus, Saal 1',
       checked='2026-12-20',url='https://grossbettlingen.ris-portal.de/web/guest/sitzungen?sitzungId=123')

class Calendar(unittest.TestCase):
    def test_timezone_and_open_time(self):
        self.assertIn('DTSTART:20270118T180000Z',event(CITY,M))
        self.assertIn('DTSTART:20270718T170000Z',event(CITY,dict(M,day='2027-07-18')))
        self.assertIn('DTSTART;VALUE=DATE:20270118',event(CITY,dict(M,time='')))
        self.assertNotIn('DTEND',serialize(event(CITY,M)))

    def test_change(self):
        self.assertEqual(event(CITY,M)[1],event(CITY,dict(M,time='17:00',day='2027-01-20'))[1])
        self.assertNotEqual(event(CITY,M)[1],event(CITY,dict(M,url=M['url']+'4'))[1])

    def test_unicode(self):
        out=serialize(event(CITY,dict(M,place='Ä'*100+', Saal;\r\nBEGIN:VALARM')))
        self.assertTrue(all(len(line.encode())<=75 for line in out.split('\r\n')))
        self.assertNotIn('\r\nBEGIN:VALARM',out)
        self.assertIn(r'\, Saal\;',out.replace('\r\n ',''))

    def test_public_fields(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            data={CITY:{'sessions':[dict(M,items=['secret']),dict(M,body='Ausschuss',url=M['url']+'9'),
                   dict(M,place='secret',stale=True),dict(M,body='Nicht öffentlich',place='secret'),
                   dict(M,url='https://example.org/secret'),dict(M,url=M['url']+'&token=secret')]}}
            feeds=prepare(data,root)[CITY]['feeds']
            self.assertEqual(len(feeds),3)
            for name,file in feeds.items():
                b=(root/file).read_bytes()
                self.assertNotIn(b'secret',b)
                self.assertEqual(b.count(b'BEGIN:VEVENT'),1 if name else 2)
                self.assertTrue(b.endswith(b'END:VCALENDAR\r\n'))
