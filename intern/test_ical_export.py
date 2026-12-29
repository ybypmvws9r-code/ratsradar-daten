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
        self.assertNotIn('DTEND',serialize(event(CITY,dict(M,time=''))))
        self.assertIn('DTEND:20270118T200000Z',event(CITY,M))
        self.assertIn('geschätzt',serialize(event(CITY,M)))
        known=dict(M,day='2026-09-28',endTime='20:33')
        self.assertIn('DTEND:20260928T183300Z',event(CITY,known,True))
        self.assertNotIn('geschätzt',serialize(event(CITY,known)))

    def test_public_time(self):
        from calendar_sync import ris_detail,html
        row=dict(M,endTime='21:00')
        ris_detail(row,html.fromstring('<p>Öffentlicher Teil: 19:00 - 20:33</p>'))
        self.assertEqual(row['endTime'],'20:33')
        ris_detail(row,html.fromstring('<p>Öffentlicher Teil: ab 19:00</p>'))
        self.assertNotIn('endTime',row)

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

class Notices(unittest.TestCase):
    def test_notice(self):
        import le_notices as le
        msg='<p id="anker125">Am Dienstag, 12.01.2027 findet um 17:00 Uhr im Bürgersaal eine öffentliche Sitzung des Stadtwerkeausschusses statt.</p>'
        row,=le.parse(msg+'<div><ol><li>Beratung</li><li>Nichtöffentlicher Teil</li><li>Geheim</li></ol></div>')
        self.assertEqual([x[1] for x in row['items']],['Beratung'])
        self.assertEqual(row['body'],'Stadtwerkeausschuss')
        city='Leinfelden-Echterdingen'
        self.assertTrue(prepare({city:{'sessions':[row]}})[city]['feeds'])
        self.assertFalse(prepare({city:{'sessions':[dict(row,url=le.URL+'#bad')]}})[city]['feeds'])
        self.assertFalse(list(le.parse(msg.replace('eine öffentliche','eine nicht öffentliche'))))
        self.assertFalse(list(le.parse(msg.replace('statt','abgesagt statt'))))
