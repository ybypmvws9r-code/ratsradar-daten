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
