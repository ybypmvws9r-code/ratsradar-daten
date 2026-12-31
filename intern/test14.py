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
class PartialRefresh(unittest.TestCase):
 def test_batch(self):
  import sys
  repo=Path(__file__).resolve().parents[1]/'repo'
  with patch.object(sys,'path',[str(repo),*sys.path]):
   import publish
   with patch.object(publish,'load',return_value=json.loads((repo/'cities.json').read_text())):
    import update
  def attempt(broken,args=()):
   sources={city:(Path('fixture'),[[city,'','','Test',2026,'https://example.org/','','']]) for city in ('Owen','Nürtingen')}
   state={city:{'checked':'2025-01-01'} for city in sources}
   def fake(city,rows):
    if city in broken:raise ValueError('fixture')
    return rows
   with patch.object(update,'enabled',set(sources)), patch.object(update,'meetings',fake), patch.object(update,'snapshot',return_value=(sources,state)), patch.object(update,'save'), patch('builtins.print'):
    update.main(args)
   return state
  state=attempt({'Owen'})
  self.assertEqual(state['Owen'],dict(checked='2025-01-01',error=update.today.isoformat()))
  self.assertEqual(state['Nürtingen'],dict(checked=update.today.isoformat()))
  with self.assertRaises(SystemExit):attempt({'Owen','Nürtingen'})
  with self.assertRaises(SystemExit):attempt({'Owen'},['Owen'])
 def test_missing_past_agenda(self):
  import sys,datetime
  repo=Path(__file__).resolve().parents[1]/'repo'
  with patch.object(sys,'path',[str(repo),*sys.path]):
   import update
  day='2026-12-08'
  u='https://owen.ris-portal.de/web/guest/sitzungen?sitzungId=197588'
  history=[['Owen','Tagesordnungspunkt','TOP 1','Haushalt',2026,u,'','',day]]
  events=json.dumps([dict(start=day,sessionLink=u,label='GR')])
  empty='Sitzung am 08.12.2026 Tagesordnungspunkte noch nicht vorhanden'
  with patch.object(update,'today',datetime.date(2026,12,29)), patch.object(update,'retained',set()), patch.object(update,'status',{}):
   with patch.object(update,'get',side_effect=[events,empty]):
    self.assertEqual(update.meetings('Owen',history),history)
    self.assertEqual(update.retained,{('Owen',day)})
   with patch.object(update,'get',side_effect=[events,'Sitzung nicht abrufbar']):
    with self.assertRaises(ValueError):update.meetings('Owen',history)
 def test_redirect(self):
  import fetch
  from types import SimpleNamespace
  u='https://ris.esslingen.de/termin'
  def response(body):return SimpleNamespace(returncode=0,stdout=body)
  with tempfile.TemporaryDirectory() as tmp, patch.object(fetch,'cache',Path(tmp)), patch.object(fetch.sp,'run') as req, patch.object(fetch.time,'sleep'):
   req.return_value=response(b'\n302\nhttps://example.org/termin')
   self.assertEqual(fetch.fetch(u,False),'redirect-rejected')
   self.assertEqual(req.call_count,1)
   req.return_value=response(b'\n302\nhttps://ris.esslingen.de/login?test')
   self.assertEqual(fetch.fetch(u,False),'login-required')
   self.assertIn(u,fetch.login_pages)
   self.assertFalse(fetch.path(u,False).exists())
   req.side_effect=[response(b'\n301\nhttps://ris.esslingen.de/termin/'),response(b'Agenda\n200\n')]
   self.assertEqual(fetch.fetch(u,False),'ok')
   self.assertEqual(fetch.read(u,False),'Agenda')
   self.assertNotIn(u,fetch.login_pages)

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
 def test_archive_and_retry(self):
  import daily,os,datetime
  today=datetime.datetime.now(daily.BERLIN).date().isoformat()
  idx={'files':[dict(city='Owen',error=today,archivedAgendas=['2000-01-01'])]}
  with patch.dict(os.environ,RR_OWEN_ARCHIVE='[]'):
   report=daily.review(idx,{}, {},[],{})
   self.assertIn('Owen',report['notices'])
   self.assertFalse(report['errors'])
   self.assertIn('Owen',daily.review(idx,{'cities':{'Owen':{'missing':1}}},{},[],{})['errors'])
  with patch.dict(os.environ,RR_OWEN_ARCHIVE='[]'):
   idx['files'][0].pop('archivedAgendas')
   self.assertIn('Owen',daily.review(idx,{}, {},[],{})['errors'])
 def test_republish_archive(self):
  import os,sys,daily,datetime
  repo=Path(__file__).resolve().parents[1]/'repo'
  today=datetime.datetime.now(daily.BERLIN).date().isoformat()
  with patch.object(sys,'path',[str(repo),*sys.path]):
   import publish
  row=['Owen','TOP','1','Test',2026,'https://owen.ris-portal.de/','','','2000-01-01']
  source=({'Owen':(Path('owen.json'),[row])},{'Owen':{'error':today}})
  with tempfile.TemporaryDirectory() as folder,patch.object(publish,'snapshot',return_value=source),patch.object(publish,'generate',return_value=([[1],['A','B']],[])),patch('builtins.print'):
   for dates,expected in [(['2000-01-01'],False),(['2000-01-02'],True),([],True)]:
    with patch.dict(os.environ,RR_OWEN_ARCHIVE=json.dumps(dates)):
     publish.publish(folder)
    idx=json.loads((Path(folder)/'index.json').read_text())
    self.assertEqual(bool(daily.review(idx,{}, {},[],{})['errors']),expected)
 def test_public_fallback(self):
  import daily,datetime
  today=datetime.datetime.now(daily.BERLIN).date().isoformat()
  city='Leinfelden-Echterdingen'
  current=dict(notice=True,portalLogin=True,checked=today,day=today)
  old=dict(stale=True,fetchFailed=True,day='2000-01-01')
  def check(*items):
   return daily.review({'files':[]},{},{city:{'sessions':list(items)}},[],{})
  self.assertFalse(check(current,old)['errors'])
  self.assertEqual(len(check(current,old)['notices'][city]),2)
  for items in [(old,), (dict(current,portalLogin=False),old), (dict(current,checked='2000-01-01'),old),
                (current,dict(old,day=today)),(current,dict(old,day=today,fetchFailed=False))]:
   self.assertIn(city,check(*items)['errors'])
 def test_public_status(self):
  import daily,json,os
  with patch.dict(os.environ,RR_LAST='null',RR_FULL='true',GITHUB_RUN_ID='12',GITHUB_STEP_SUMMARY=''):
   with patch.object(Path,'write_text') as write, patch('builtins.print'):
    daily.stamp({'errors':{'A':['RIS']},'gaps':{}})
    self.assertEqual(json.loads(write.call_args.args[0]).keys(),{'run','completed','retry'})
    self.assertTrue(json.loads(write.call_args.args[0])['retry'])
    daily.stamp({'errors':{},'gaps':{'B':'0 von 5'}})
    self.assertFalse(json.loads(write.call_args.args[0])['retry'])

class PublicSources(unittest.TestCase):
 def test_no_protocol(self):
  import calendar_sync
  calendar_sync.add_protocol({'protocol':None})
 def test_unnumbered(self):
  row=['Plochingen','Tagesordnungspunkt','TOP · 1','Gedenken',2026,'https://plochingen.gremien.info/meeting/1081']
  item={'number':'','title':'Gedenken','documents':[{'documentUrl':'https://plochingen.gremien.info/a.pdf','documentType':{'name':'Beschluss'}}]}
  def matches(items):return list(catalog.items(row,json.dumps({'agenda_items':items})))
  self.assertEqual(len(matches([item])),1)
  row[2]='TOP  · 1'
  self.assertEqual(len(matches([item])),1)
  self.assertFalse(matches([item,item]))
  self.assertFalse(matches([dict(item,number='1')]))
 def test_invitation(self):
  row=['Lenningen','Tagesordnungspunkt','TOP 00','Einladung',2026,'https://meeting-mobile.de/mm/a']
  page='<td class="meetingSubNoC">00</td><a href="/a/download?file=Einladung.pdf">'
  self.assertEqual(len(list(catalog.items(row,page))),1)
  row[2]='TOP 00 · Gemeinderat'
  self.assertEqual(len(list(catalog.items(row,page))),1)
  row[3]='Bauantrag'
  self.assertFalse(list(catalog.items(row,page)))
 def test_topic_files(self):
  u='https://www.lichtenwald.de/ris.html#/councilservice/entry/view/36/2026-11-24'
  row=['Lichtenwald','Tagesordnungspunkt','TOP 3','Wald',2026,u]
  session={'url':u,'publicFiles':[['3','Wald','councilservice/a.pdf'],['3','Wald','councilservice/../b.pdf'],['4','Wald','councilservice/c.pdf']]}
  with patch.object(Path,'exists',return_value=True),patch.object(Path,'read_text',return_value=json.dumps({'_extra':{'Lichtenwald':{'sessions':[session]}}})):
   results=catalog.catalog([row,row[:3]+['Anderes',2026,u]])
   self.assertEqual(results,{'https://lichtenwald.mein-intra.net/data/file/councilservice/a.pdf':['Sitzungsunterlage',{0}]})
if __name__=='__main__':unittest.main()
