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
