// Run with node --test intern/test_projects.js
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const context=vm.createContext({startCases:{savedItems:()=>[]}})
for(const file of ['home.js','projects.js'])vm.runInContext(fs.readFileSync(__dirname+'/'+file,'utf8'),context)
const {rrProjects,rrProjectLevel,rrProjectData,startCases}=context
const [fire,development,hall,school,park,bridge]=rrProjects()
test('Pilot boundaries and distinct construction phases',()=>{
 assert.equal(rrProjectLevel(fire,fire.city,'Umbau Feuerwehrgerätehaus','GR · TOP 4 · GR-2024-21'),3)
 assert.equal(rrProjectLevel(fire,fire.city,'Umbau Feuerwehrgerätehaus','GR-2024-211'),2)
 assert.equal(rrProjectLevel(fire,hall.city,'Umbau Feuerwehrgerätehaus','GR-2024-21'),0)
 assert.equal(rrProjectLevel(fire,fire.city,'Feuerwehrgerätehaus - Sanierung der Attika'),1)
 assert.equal(rrProjectLevel(development,development.city,'Baugebiet Kirchertäcker II'),0)
 assert.equal(rrProjectLevel(school,school.city,'Max-Planck-Gymnasium Erweiterung'),1)
 assert.equal(rrProjectLevel(bridge,bridge.city,'Benennung Mettinger Brücke'),1)
 assert.equal(rrProjectLevel(park,park.city,'Neckaruferpark Herstellung'),2)
})
test('Keep aggregate payments separate and detect changed votes',()=>{
 rrProjects.records={[hall.city]:[{investment:{categoryOnly:true,projects:[['Sanierung Inselhalle',1,1,1]]}}]}
 const r={city:hall.city,title:'Sanierung Inselhalle',first:'2026-01-03',events:[{vote:'offen'}]}
 startCases.savedItems=()=>[r,{...r,first:'2025-01-03',events:[]}]
 const snapshot=rrProjectData(hall)
 assert.equal(snapshot.money.length,0)
 assert.equal(snapshot.calendar[0].t.first,'2025-01-03')
 r.events[0].vote='angenommen'
 assert.notEqual(snapshot.stamp,rrProjectData(hall).stamp)
})
test('Expanded projects keep financial aliases and unrelated topics separate',()=>{
 const list=rrProjects()
 assert.equal(new Set(list.map(p=>p.id)).size,list.length)
 const school=list.find(p=>p.city==='Neuhausen a.d.F.')
 assert.equal(rrProjectLevel(school,'Neuhausen auf den Fildern','Baukosten Anton-Walter-Grundschule'),2)
 assert.equal(rrProjectLevel(school,'Neuhausen a.d.F.','Sanierung Kläranlage'),0)
 const hall=list.find(p=>p.city==='Bempflingen')
 assert.equal(rrProjectLevel(hall,'Bempflingen','Sanierung Schulturnhalle: Vergabe Dach'),2)
 assert.equal(rrProjectLevel(hall,'Beuren','Sanierung Schulturnhalle: Vergabe Dach'),0)
})
test('Personal project matches local titles and exact references, excluding aggregate expenditure',()=>{
 const p={city:fire.city,title:'Umbau Feuerwehrgerätehaus Großbettlingen',keywords:'',refs:'GR-2024-21'}
 const r={city:p.city,title:'Schlussabrechnung',ref:'GR · TOP 3 · GR-2024-21'}
 const investment={projects:[['Feuerwehrgerätehaus · Schlusszahlung',0,12300,21]]}
 const records=[r,{...r,city:hall.city},{...r,ref:'GR-2024-211'}]
 const annual={[p.city]:[{year:2024,investment},{year:2023,investment:{...investment,categoryOnly:true}}]}
 const hits=context.rrOwnHits(p,records,annual)
 assert.equal(hits.cases.length,1)
 assert.equal(hits.money.length,1)
 assert.equal(hits.group('Brandschutz','1260','Feuerwehr'),true)
})
test('Personal project respects phase numbers, literal terms and municipality aliases',()=>{
 const p={city:fire.city,title:'Baugebiet Kirchertäcker III',keywords:'',refs:''}
 const match=context.rrOwnMatch(p)
 assert.equal(match.reason('Baugebiet Kirchertäcker II'),'')
 assert.ok(match.reason('Erschließung Kirchertäcker III'))
 p.city='Neuhausen a.d.F.'
 p.keywords='Anton-Walter-Schule, [.*], Anton-Walter-Grundschule'
 const investment={projects:[['Baukosten Anton-Walter-Grundschule',100,125,13],['Sporthalle',200,210,14]]}
 assert.equal(context.rrOwnHits(p,[],{'Neuhausen auf den Fildern':[{year:2022,investment}]}).money.length,1)
})
vm.runInContext(fs.readFileSync(__dirname+'/monitor.js','utf8'),context)
const {rrMonitorItems,rrMonitorDiff}=context
test('Read receipts compare each source to its own baseline without clearing pending items',()=>{
 const first={key:'a',scope:'core',hash:'1'}
 const second={key:'b',scope:'core',hash:'2'}
 const pdf={key:'c',scope:'pdf2025',hash:'3'}
 const before=rrMonitorDiff(null,[first],['core'],'today')
 assert.equal(before.pending.length,0)
 const items=[{...first,hash:'changed'},second,pdf]
 const after=rrMonitorDiff(before.next,items,['core','pdf2025'],'tomorrow')
 assert.equal(after.pending.length,2)
 assert.equal(after.pending[0].change,'Geändert')
 assert.equal(after.pending[1].change,'Neu')
 after.next.seen.b='2'
 assert.equal(rrMonitorDiff(after.next,items,['core'],'later').pending.length,1)
 assert.equal(rrMonitorDiff(after.next,[],['core'],'later').pending.length,0)
 assert.equal(rrMonitorDiff(after.next,items,['core'],'later').pending.length,1)
})
test('Vote, agenda, attachment, investment and budget changes remain separate',()=>{
 const p={city:fire.city,title:'Feuerwehrgerätehaus',keywords:'',refs:'',votes:{}}
 const r={city:p.city,title:p.title,ref:'TOP 5',first:'2026-02-01',events:[]}
 const annual={[p.city]:[{year:2025,investment:{projects:[[p.title,10000,5000,10]]}}]}
 const meetings=[]
 const docs=[]
 let value=123
 const scan=()=>rrMonitorItems(p,[r],annual,meetings,()=>[{city:p.city,label:'Brandschutz',values:[[2026,value]]}],docs)
 const scopes=['core','pdf2026']
 const baseline=rrMonitorDiff(null,scan(),scopes,'today').next
 r.events.push({vote:'angenommen'})
 annual[p.city][0].investment.projects[0][2]=13000
 value=234
 meetings.push({c:p.city,day:'2026-11-30',body:'GR',items:[['7',p.title]]})
 docs.push([[p.city,'TOP','5',p.title,2026],[['https://example.org/a.pdf']]])
 const changes=rrMonitorDiff(baseline,scan(),scopes,'later').pending
 assert.equal(changes.length,5)
 assert.equal(changes.filter(x=>x.change==='Geändert').length,3)
 assert.ok(changes.some(x=>x.description.includes('+30,00')))
 p.votes[context.rrCase(r).id]=-1
 assert.ok(!scan().some(x=>x.type==='Beratung'))
})
test('A corrected amount respects a hidden investment and still reports changes for a visible one',()=>{
 const p={city:fire.city,title:'Feuerwehrgerätehaus',keywords:'',refs:'',votes:{}}
 const line=[p.title,10000,5000,10]
 const data={[p.city]:[{year:2025,investment:{projects:[line]}}]}
 const id=context.rrOwnHits(p,[],data).money[0].id
 p.votes[id]=-1
 line[2]=6000
 assert.equal(rrMonitorItems(p,[],data,[]).length,0)
})
