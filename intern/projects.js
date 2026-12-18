// Reviewed, municipality-specific anchors. A document number proves only a
// reference to that document. Never allocate a payment using a title match.
function rrProjects(){
 if(rrProjects.list)return rrProjects.list
 const gb='Großbettlingen',nt='Nürtingen',es='Esslingen am Neckar'
 return rrProjects.list=[
  [gb,'Feuerwehrgerätehaus · Umbau und Erweiterung',/feuerwehrgerätehaus/i,/umbau|erweiterung|schlussabrechnung|schlusszahlung/i,['GR-2024-21'],/feuerwehr(?:geräte)?haus|feuerwehrmagazin/i],
  [gb,'Kirchertäcker III · Baugebiet',/kirchertäcker[\s,–-]+(?:III|3)\b/i,/erschließ|baugebiet|wohngebiet|bebauungsplan|bauleitplanung|schmutzwasser/i,['GR-2026-10','GR-2024-75'],/erschließung.*(?:baugebiet|wohngebiet)|(?:baugebiet|wohngebiet).*erschließung/i],
  [nt,'Inselhalle Zizishausen · Sanierung',/inselhalle/i,/sanierung|zizishausen/i,['01/2026/15.5','017/2022/GWN','036/2026/BA','020/2025/GR'],/sanierung.*halle|halle.*sanierung/i],
  [nt,'Max-Planck-Gymnasium · Schulhof Süd',/max[\s-]+planck[\s-]+gymnasium/i,/schulhof süd/i,['021/2025/BA','068/2025/BA'],/schulhof/i],
  [es,'Neckaruferpark',/neckaruferpark/i,/bauabschnitt|herstellung|neckarplateau|gestaltung/i,['67/108/2026','67/079/2024'],/uferpark|ufergestaltung/i],
  [es,'Mettinger Brücke · Erneuerung',/mettinger brücke|brücke mettingen/i,/brückenern|ersatzneubau|neubau|erneuerung/i,[],/brücken(?:erneuerung|sanierung)|ersatzneubau.*brücke/i]
 ].map(([city,title,object,action,refs,similar])=>({city,title,object,action,refs,similar,id:'j'+rrFingerprint([city,title])}))
}
function rrProjectLevel(p,city,title,ref){
 if(city!==p.city||!p.object.test(title))return 0
 if(p.refs.includes(String(ref||'').split(' · ').at(-1)))return 3
 return p.action.test(title)?2:1
}
function rrProjectLink(parent,city,title,financial=false){
 for(const p of rrProjects()){
  if(rrProjectLevel(p,city,title)<(financial?2:1)&&!(financial&&city===p.city&&title===p.title))continue
  const b=document.createElement('button')
  b.type='button';b.className='rrProjectLink'
  b.textContent=(financial?'Projektverlauf':'Projekt prüfen')+' · '+p.title+' →'
  b.onclick=()=>rrProjects.open(p)
  parent.append(b)
 }
}
function rrProjectData(p){
 const calendar=[],related=[],other=[],money=[]
 for(const r of startCases.savedItems()){
  if(r.city!==p.city){
   if(p.similar.test(r.title)&&r.url)other.push(r)
   continue
  }
  for(const t of r.timeline||[r]){
   const ref=t.info?.[1]||t.ref
   const level=rrProjectLevel(p,t.city,t.title,ref)
   if(level)(level>1?calendar:related).push({t,r,ref,level})
  }
 }
 for(const r of rrProjects.records?.[p.city]||[]){
  if(r.investment?.categoryOnly)continue
  for(const [title,plan,actual,page] of r.investment?.projects||[]){
   if(rrProjectLevel(p,p.city,title)>=2||title===p.title)money.push({year:r.year,title,plan,actual,page,url:r.url})
  }
 }
 const date=t=>t.first||String(t.period||'')
 calendar.sort((a,b)=>date(a.t).localeCompare(date(b.t),'de'))
 money.sort((a,b)=>a.year-b.year)
 const stamp=rrFingerprint([calendar.map(({t,r})=>[date(t),t.title,t.url,t.info?.[4],t.info?.[5],r.state,r.decision,t.events?.map(e=>[e.vote,e.pdf])]),money])
 return {calendar,related,other,money,stamp}
}
function rrSetupProjects(root,tab){
 const add=(parent,tag,text,cls)=>{
  const e=document.createElement(tag)
  if(text)e.textContent=text
  if(cls)e.className=cls
  parent.append(e)
  return e
 }
 function source(parent,url,label){
  if(!/^https:\/\//.test(url||''))return
  const a=add(parent,'a',label+' ↗')
  a.href=url;a.target='_blank';a.rel='noopener noreferrer'
 }
 const panel=document.createElement('details')
 panel.className='rrProjects'
 root.querySelector('header').after(panel)
 add(panel,'summary','Projektverläufe · Pilot für drei Kommunen')
 const select=add(add(panel,'label','Projekt auswählen'),'select')
 select.id='projectSelect'
 select.add(new Option('Projekt auswählen …',''))
 for(const p of rrProjects())select.add(new Option(p.city+' · '+p.title,p.id))
 const result=add(panel,'div')
 const state=rrPersonal()
 function draw(){
  result.replaceChildren()
  const p=rrProjects().find(x=>x.id===select.value)
  if(!p)return
  const {calendar,related,other,money,stamp}=rrProjectData(p)
  add(result,'small',p.city+' · '+p.title)
  const mark=add(result,'button',null,'rrProjectLink')
  mark.id='projectMark'
  mark.type='button'
  function paint(){
   const on=state.saved.has(p.id)
   mark.textContent=on?'Projekt aus Merkliste entfernen':'Projekt merken'
   mark.setAttribute('aria-pressed',String(on))
   state.write('seen-'+p.id,on?[stamp]:[])
  }
  mark.onclick=()=>{
   if(state.saved.has(p.id))state.saved.delete(p.id)
   else state.saved.add(p.id)
   state.write('saved',[...state.saved]);paint();state.refreshSaved?.()
  }
  paint()
  state.refreshSaved?.()
  add(result,'p','Belegt ist der Bezug zur genannten Vorlage. Die Zuordnung von Haushaltspositionen nach Objekt und Maßnahme ist wahrscheinlich. Einzelzahlungen lassen sich daraus keinem Beschluss sicher zuweisen.')
  add(result,'h3','Plan und Auszahlung · Kernhaushalt')
  const euro=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'})
  if(!money.length)add(result,'p','Keine geprüften Einzelbeträge für dieses Projekt im Jahresabschluss verfügbar.')
  if(money.length)add(result,'small','Wahrscheinlich zusammengehörig · ausgewählte Positionen, keine Gesamtkosten')
  for(const m of money){
   const line=add(result,'div',null,'rrStation')
   add(line,'b',m.year+' · '+m.title)
   add(line,'p','Plan '+euro(m.plan)+' · Ist '+euro(m.actual))
   source(line,m.url+'#page='+m.page,'Abschluss · S. '+m.page)
  }
  if(rrProjects.records?.[p.city]?.some(r=>r.investment)){
   const budget=add(result,'button','Investitionen der Kommune ansehen →','rrProjectLink')
   budget.type='button'
   budget.onclick=()=>{
    document.getElementById('hhTab').click()
    document.getElementById('hhInvestment').click()
    const town=document.getElementById('jaCity')
    town.value=p.city
    document.getElementById('jaYear').value=''
    town.dispatchEvent(new Event('change'))
    town.scrollIntoView({block:'center'})
   }
  }
  add(result,'h3','Beratungen und Beschlüsse · '+calendar.length)
  if(!calendar.length)add(result,'p','Bisher keine eindeutige oder wahrscheinliche Beratung ermittelt.')
  function entry(parent,{t,r,ref,level}){
   const line=add(parent,'div',null,'rrStation')
   const date=t.first?.split('-').reverse().join('.')||t.period||'Datum offen'
   add(line,'small',[date,level===3?'Belegt · Vorlage '+ref:level===2?'Wahrscheinlich zusammengehörig':'Thematisch ähnlich',t.ref===ref?'':t.ref].filter(Boolean).join(' · '))
   add(line,'b',t.title)
   if(level>1){
    if(t.info?.[5]&&t.info[5]!==t.info[4])add(line,'p',t.info[5])
    if(t.info?.[6])source(add(line,'div'),t.info[6],'Vorlage')
    const vote=t.info?.[4]
    if(vote)add(line,'p',[t.info[3],vote].filter(Boolean).join(' · '))
    if(t.decision)add(line,'p',[t.state,t.decision].filter(Boolean).join(' · '))
    for(const e of t.events||[])rrResult(line,e)
   }
   source(line,t.url,'Originalquelle')
   if(level>1)startCalendar.back?.(line,t)
   const b=add(line,'button','Vorgang öffnen →','rrProjectLink')
   b.type='button';b.onclick=()=>{panel.open=false;startCases.openSaved(rrCase(r).id,'Projektverlauf · '+p.title)}
  }
  for(const x of calendar)entry(result,x)
  const d=add(result,'details')
  add(d,'summary','Thematisch ähnlich · weitere Fundstellen')
  add(d,'p','Diese Treffer sind dem Projekt nicht zugeordnet.')
  for(const x of related)entry(d,x)
  add(d,'h3','Andere Kommunen · Auswahl')
  if(!other.length)add(d,'p','Keine ähnlichen Titel gefunden.')
  for(const r of other.sort((a,b)=>String(b.first||'').localeCompare(String(a.first||''))).slice(0,6)){
   source(add(d,'p'),r.url,r.city+' · '+r.title)
  }
 }
 select.onchange=draw
 rrProjects.open=p=>{
  tab.click();panel.open=true;select.value=p.id;draw()
  select.focus({preventScroll:true});panel.scrollIntoView({block:'start'})
 }
 state.refreshSaved?.()
}
