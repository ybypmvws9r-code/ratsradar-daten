import unittest
from unittest.mock import patch
from urllib.error import HTTPError
import supplement as s

class Region(unittest.TestCase):
    def test_calendar(self):
        base='https://region-stuttgart.ratsinfomanagement.net/'
        def event(day,n):
            return f'BEGIN:VEVENT\nSUMMARY:Regionalversammlung\nDTSTART:{day}T120000Z\nDESCRIPTION:{base}{n}\nEND:VEVENT\n'
        feed=event('20250401',1)+event('20270401',2)*2+event('20270501',3).replace('SUMMARY','STATUS:CANCELLED\nSUMMARY')
        old=dict(day='2025-04-01',url=base+'1',items=['TOP'],stale=True)
        with patch.object(s,'today','2026-12-20'),patch.object(s,'fetch',return_value=feed),patch.object(s,'page',side_effect=HTTPError(base,403,'',{},None)) as page:
            rows=list(s.regional([old]))
        page.assert_called_once_with(base+'2')
        self.assertEqual(len(rows),2)
        self.assertEqual(rows[1]['items'],['TOP'])
        self.assertTrue(rows[1]['stale'])

import region_sources as v
from lxml import html

class Publications(unittest.TestCase):
    def test_public_only(self):
        h=html.fromstring("""<table>
        <tr><td class="column-topnrtext">Ö</td><td>Öffentlicher Teil</td><td></td><td></td></tr>
        <tr><td class="column-topnrtext">1</td><td>Regionalplan</td><td>42</td><td><a href="/sdnetrim/1.pdf">Vorlage</a></td></tr>
        <tr><td class="column-topnrtext">N</td><td>Nicht öffentlich</td><td></td><td></td></tr>
        <tr><td class="column-topnrtext">2</td><td>Intern</td><td></td><td><a href="/sdnetrim/2.pdf">Anlage</a></td></tr></table>""")
        docs={}
        s.ess_detail(dict(url=v.RIS+'/tops/'),h,docs)
        self.assertEqual(list(docs),[v.RIS+'/sdnetrim/1.pdf'])

    def test_date_and_links(self):
        page=b'<title>Archiv</title><main><time itemprop="datePublished" datetime="2024-02-01"></time><a href="/a.pdf">Plan</a><a href="https://other.invalid/b.pdf">Fremd</a></main>'
        with patch.object(v,'download',return_value=page):
            a=v.article(v.BASE+v.NEWS+'test/','2026')
        self.assertEqual(a['day'],'2024-02-01')
        self.assertEqual(list(a['links']),[v.BASE+'/a.pdf'])

    def test_pdf_pages(self):
        with patch.object(v,'download',side_effect=lambda u,out:out.write(b'%PDF')),patch.object(v.subprocess,'run') as run:
            run.return_value.stdout=b'\fWindkraft\f'
            self.assertEqual(v.pdf_index('test')['pages'],['','windkraft'])
            run.return_value.stdout=b'Personalakte'
            self.assertEqual(v.pdf_index('test')['status'],'excluded')

    def test_preserve_on_error(self):
        pdf=v.BASE+'/a.pdf'
        old={'articles':{v.WIND:dict(day='',title='Plan',type='Plan',stamp='1',checked='2023',links={pdf:'Plan'})},
             'pdfs':{pdf:dict(status='ok',pages=['windkraft'])}}
        with patch.object(v,'catalog',return_value={v.WIND:'2'}),patch.object(v,'download',side_effect=TimeoutError):
            data=v.update(old,[])
        self.assertTrue(data['pdfs'][pdf]['failed'])
        self.assertEqual(data['pdfs'][pdf]['pages'],['windkraft'])
        self.assertIn(v.WIND,data['failed'])

    def test_multiple_publications_one_pdf(self):
        pdf=v.BASE+'/plan.pdf'
        articles={v.BASE+'/'+year:dict(type='Verbandsmeldung',day=year+'-05-01',links={pdf:'Plan'}) for year in ['2024','2025']}
        index=v.references(articles,[],{pdf:dict(pages=['test'])})
        self.assertEqual(list(index),[pdf])
        self.assertEqual([x['day'] for x in index[pdf]['refs']],['2025-05-01','2024-05-01'])
        self.assertEqual(index[pdf]['pages'],['test'])

    def test_calendar_export(self):
        import json,gzip,base64
        index=dict(articles={'test':'Windkraft'},pdfs={})
        snapshot={'_extra':{s.REGION:dict(index=index)}}
        packed=v.pack_calendar(snapshot)['_extra'][s.REGION]
        self.assertNotIn('index',packed)
        self.assertEqual(index,json.loads(gzip.decompress(base64.b64decode(packed['packedIndex']))))

    def test_sitemap_drop(self):
        with patch.object(v,'catalog',return_value={v.WIND:'2'}):
            with self.assertRaises(ValueError):v.update({'total':200},[])

    def test_pdf_reader_starts_at_first_byte(self):
        import os
        from types import SimpleNamespace
        def reader(cmd,stdin,**kw):
            self.assertEqual(os.read(stdin.fileno(),4),b'%PDF')
            return SimpleNamespace(stdout=b'Windkraft')
        with patch.object(v,'download',side_effect=lambda u,out:out.write(b'%PDF'+b' '*5000)),patch.object(v.subprocess,'run',reader):
            self.assertEqual(v.pdf_index('test')['status'],'ok')
