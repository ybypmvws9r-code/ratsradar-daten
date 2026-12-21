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
  [es,'Mettinger Brücke · Erneuerung',/mettinger brücke|brücke mettingen/i,/brückenern|ersatzneubau|neubau|erneuerung/i,[],/brücken(?:erneuerung|sanierung)|ersatzneubau.*brücke/i],
  ['Aichwald','Parkraumkonzept Aichelberg',/aichelberg/i,/parkraumkonzept/i,[],/parkraumkonzept/i],
  ['Altbach','Feuerwehrgerätehaus · Sanierung und Aufstockung',/feuerwehrgerätehaus/i,/aufstockung|sanierung/i,[],/feuerwehrgerätehaus/i],
  ['Altdorf','Grundschulerweiterung und Einfeldsporthalle',/einfeldsporthalle/i,/neubau|erweiterung/i,[],/einfeldsporthalle/i],
  ['Bempflingen','Schulturnhalle · Sanierung',/schulturnhalle/i,/sanierung/i,[],/schulturnhalle/i],
  ['Beuren','Kleinschwimmhalle · Bau',/kleinschwimmhalle/i,/bau|sachstand|vergabe|sanierung/i,[],/schwimmhalle/i],
  ['Bissingen an der Teck','Gewerbegebiet Fürhaupten',/fürhaupten/i,/gewerbegebiet|erschließung/i,[],/gewerbegebiet.*erschließung/i],
  ['Denkendorf','Kinderhaus Alter Eichwald',/alter.eichwald/i,/kinderhaus/i,[],/kinderhaus.*neubau|neubau.*kinderhaus/i],
  ['Dettingen u.T.','Schloßberghalle · Dachverglasung',/schlo[ßs]s?berghalle/i,/dachverglasung/i,[],/dachverglasung/i],
  ['Filderstadt','Gartenhallenbad · Generalsanierung',/gartenhallenbad/i,/generalsanierung/i,[],/hallenbad.*sanierung|sanierung.*hallenbad/i],
  ['Frickenhausen','Ortsmitte · Parkraumbewirtschaftung',/ortsmitte/i,/parkraumbewirtschaftung/i,[],/parkraumbewirtschaftung/i],
  ['Hochdorf','Breitwiesenschule · Pavillon',/breitwiesenschule/i,/pavillon/i,[],/schulpavillon/i],
  ['Holzmaden','Flutlichtanlage Hauptspielfeld',/hauptspielfeld/i,/flutlichtanlage/i,[],/flutlichtanlage/i],
  ['Leinfelden-Echterdingen','Goldwiesenschule · Neubau',/goldwiesenschule/i,/neubau|verlagerung/i,[],/neubau.*grundschule/i],
  ['Lenningen','Rathaus Oberlenningen · Sanierung',/rathaus oberlenningen/i,/sanierung|verwaltungsanbau/i,[],/sanierung.*rathaus/i],
  ['Lichtenwald','Stichweg Hauptstraße · Erschließung',/stichweg/i,/hauptstraße/i,[],/erschließung.*stichweg/i],
  ['Neckartailfingen','Liebenauschule · Sanierung',/liebenauschule/i,/sanierung/i,[],/sanierung.*grundschule/i],
  ['Neckartenzlingen','Solarpark · Bauleitplanung',/solarpark/i,/bebauungsplan|satzungsbeschluss/i,[],/solarpark/i],
  ['Neuhausen a.d.F.','Anton-Walter-Schule · Neubau',/anton.walter.(grund)?schule/i,/neubau|baukosten/i,[],/neubau.*grundschule/i],
  ['Ohmden','Wiestalkindergarten · Bauplanung',/wiestalkindergarten/i,/kosten|planung|bauarbeiten/i,[],/kindergarten.*planung/i],
  ['Owen','Rathaus · Sanierung und Erweiterung',/rathaus/i,/sanierung und erweiterung/i,[],/rathaus.*sanierung/i],
  ['Plochingen','Gymnasium · Generalsanierung',/gymnasium/i,/generalsanierung|sanierung gymnasium/i,[],/sanierung.*gymnasium/i],
  ['Plochingen','Otto-Konz-Brücke · Sanierung',/otto.konz.brücke/i,/sanierung|rollenlager/i,[],/brückensanierung/i],
  ['Schlaitdorf','Parkraumkonzept',/parkraumkonzept/i,/bürger|gemeinde schlaitdorf/i,[],/parkraumkonzept/i],
  ['Weilheim a. d. Teck','Limburgschule · Neubau Turnhalle',/limburgschule/i,/turnhalle/i,[],/neubau.*turnhalle/i],
  ['Wernau (Neckar)','Adlerstraße Ost III · Wohngebiet',/adlerstraße ost iii\b/i,/baugebiet|wohngebiet|vermarktung/i,[],/vermarktung.*baugebiet/i],
 ].map(([city,title,object,action,refs,similar])=>({city,title,object,action,refs,similar,id:'j'+rrFingerprint([city,title])}))
}
function rrProjectTown(city){
 return city==='Neuhausen auf den Fildern'?'Neuhausen a.d.F.':city==='Weilheim an der Teck'?'Weilheim a. d. Teck':city
}
function rrProjectLevel(p,city,title,ref){
 if(rrProjectTown(city)!==p.city||!p.object.test(title))return 0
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
 const budgetCity=Object.keys(rrProjects.records||{}).find(c=>rrProjectTown(c)===p.city)
 for(const r of rrProjects.records?.[budgetCity]||[]){
  if(r.investment?.categoryOnly)continue
  for(const [title,plan,actual,page] of r.investment?.projects||[]){
   if(rrProjectLevel(p,p.city,title)>=2||title===p.title)money.push({year:r.year,title,plan,actual,page,url:r.url})
  }
 }
 const date=t=>t.first||String(t.period||'')
 calendar.sort((a,b)=>date(a.t).localeCompare(date(b.t),'de'))
 money.sort((a,b)=>a.year-b.year)
 const stamp=rrFingerprint([calendar.map(({t,r})=>[date(t),t.title,t.url,t.info?.[4],t.info?.[5],r.state,r.decision,t.events?.map(e=>[e.vote,e.pdf])]),money])
 return {calendar,related,other,money,stamp,budgetCity}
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
 const ordered=[...rrProjects()].sort((a,b)=>a.city.localeCompare(b.city,'de')||a.title.localeCompare(b.title,'de'))
 add(panel,'summary','Projektverläufe · '+ordered.length+' Projekte in '+new Set(ordered.map(p=>p.city)).size+' Kommunen')
 const select=add(add(panel,'label','Projekt auswählen'),'select')
 select.id='projectSelect'
 select.add(new Option('Projekt auswählen …',''))
 for(const p of ordered)select.add(new Option(p.city+' · '+p.title,p.id))
 const result=add(panel,'div')
 const state=rrPersonal()
 function draw(){
  result.replaceChildren()
  const p=rrProjects().find(x=>x.id===select.value)
  if(!p)return
  const {calendar,related,other,money,stamp,budgetCity}=rrProjectData(p)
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
  if(rrProjects.records?.[budgetCity]?.some(r=>r.investment)){
   const budget=add(result,'button','Investitionen der Kommune ansehen →','rrProjectLink')
   budget.type='button'
   budget.onclick=()=>{
    document.getElementById('hhTab').click()
    document.getElementById('hhInvestment').click()
    const town=document.getElementById('jaCity')
    town.value=budgetCity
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

// Literal matching only. Private projects never enter the shared catalogue.
function rrOwnMatch(project){
 const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/ß/g,'ss').replace(/[^\p{L}\d]+/gu,' ').trim()
 const terms=project.keywords.split(',').map(norm).filter(Boolean)
 const base=(' '+norm(project.title)+' ').replace(' '+norm(project.city)+' ',' ').trim()
 const words=base.split(' ').filter(w=>(w.length>=4||/^(?:[ivx]+|[0-9]+)$/.test(w))&&!/^(umbau|neubau|sanierung|erweiterung|baugebiet|wohngebiet|erschliessung|projekt|einer|eines|neues|neue|beschaffung|planung|massnahmen|stadt|gemeinde)$/.test(w))
 const needles=terms.length?terms:[words.some(w=>w.length>=4)?words.join(' '):base||norm(project.title)]
 const refs=project.refs.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean)
 const matches=(text,term)=>(' '+norm(text)+' ').includes(' '+term+' ')
 function reason(title,ref){
  const number=String(ref||'').split(' · ').at(-1).trim()
  if(refs.includes(number.toLowerCase()))return 'Aktenzeichen · '+number
  const phrase=needles.find(w=>matches(title,w))
  if(phrase)return 'Suchbegriff · '+phrase
  if(!terms.length&&words.length>1&&words.some(w=>w.length>=4)&&words.every(w=>matches(title,w)))return 'Wörter im Projektnamen'
  return ''
 }
 function group(label,code,alias){
  return needles.some(w=>w===code||matches(label,w)||[alias,label].some(v=>v&&norm(v).length>=4&&w.includes(norm(v))))
 }
 return {reason,group}
}
function rrOwnHits(project,records,annual){
 const match=rrOwnMatch(project),cases=[],money=[]
 const local=city=>rrProjectTown(city)===rrProjectTown(project.city)
 for(const r of records){
  if(!local(r.city))continue
  const why=(r.timeline||[r]).map(t=>match.reason(t.title,t.info?.[1]||t.ref)).find(Boolean)
  if(why)cases.push({r,why,id:rrCase(r).id})
 }
 cases.sort((a,b)=>String(b.r.first||b.r.period||'').localeCompare(String(a.r.first||a.r.period||'')))
 for(const [city,rows] of Object.entries(annual||{})){
  if(!local(city))continue
  for(const r of rows){
   if(r.investment?.categoryOnly)continue
   for(const [title,plan,actual,page] of r.investment?.projects||[]){
    const why=match.reason(title)
    if(why)money.push({title,plan,actual,page,year:r.year,url:r.url,why,id:'m3'+rrFingerprint([city,r.year,title,page]),oldId:'m'+rrFingerprint([city,r.year,title,page,plan,actual])})
   }
  }
 }
 return {cases,money:money.sort((a,b)=>a.year-b.year),group:match.group}
}
function rrOwnProjects(picker,context){
 const root=document.getElementById('homeProjects')
 const key='rr20-own-projects-v1'
 let projects=[],original,editing=''
 function add(parent,tag,text){
  const node=document.createElement(tag)
  if(text)node.textContent=text
  parent.append(node);return node
 }
 function button(parent,title,fn){
  const b=add(parent,'button',title);b.type='button';b.onclick=fn;return b
 }
 function field(title,id,tag='input'){
  const e=add(add(editor,'label',title),tag)
  e.id=id;return e
 }
 add(root,'h2','Meine Projekte')
 add(root,'p','RatsRadar sucht in deiner Kommune nach passenden Vorgängen und Investitionen. Projekte und Auswahl bleiben in diesem Browserprofil.')
 button(root,'Projekt anlegen',()=>edit())
 const status=add(root,'div');status.setAttribute('role','status')
 const editor=add(root,'form');editor.hidden=true
 const city=field('Kommune','ownTown','select')
 for(const option of picker.options)city.add(new Option(option.text,option.value))
 const name=field('Projektname','ownName')
 name.required=true;name.maxLength=120;name.placeholder='Umbau Feuerwehrgerätehaus'
 const terms=field('Alternative Suchbegriffe (optional)','ownTerms')
 terms.placeholder='Feuerwehrgerätehaus, Feuerwehrhaus'
 add(editor,'small','Ohne Eingabe gilt der Projektname. Mit Komma getrennte Suchbegriffe ersetzen ihn. Jeder Begriff kann einen Treffer liefern.')
 const refs=field('Aktenzeichen (optional, mit Komma trennen)','ownRefs')
 refs.placeholder='GR-2024-21'
 add(editor,'button','Projekt speichern').type='submit'
 button(editor,'Abbrechen',()=>{editor.hidden=true;editing='';status.textContent=''})
 const list=add(root,'div')
 const watch=rrWatchProjects({...context,add,button,openProject(id){
  const d=[...list.children].find(el=>el.dataset.project===id)
  if(d){d.open=true;d.scrollIntoView({block:'start'})}
 }})
 document.getElementById('homeProjectJump').onclick=()=>root.scrollIntoView({block:'start'})
 function edit(p){
  if(!editor.hidden&&!confirm('Aktuelle Eingaben verwerfen?'))return
  editing=p?.id||'';city.value=p?.city||picker.value
  name.value=p?.title||'';terms.value=p?.keywords||'';refs.value=p?.refs||''
  status.textContent='';editor.hidden=false;name.focus()
 }
 function save(next){
  try{
   if(original!==localStorage.getItem(key)){
    status.textContent='Projekte wurden in einem anderen Tab geändert. Bitte neu laden.';return false
   }
   const data=JSON.stringify(next)
   localStorage.setItem(key,data);original=data;projects=next
   status.textContent='';return true
  }catch{status.textContent='Speichern nicht möglich. Bitte Browserspeicher prüfen.';return false}
 }
 editor.onsubmit=e=>{
  e.preventDefault()
  const p={id:editing||crypto.randomUUID(),title:name.value.trim(),city:city.value,keywords:terms.value.trim(),refs:refs.value.trim(),votes:projects.find(x=>x.id===editing)?.votes||{}}
  if(!p.city||!p.title||!/[0-9\p{L}]/u.test(p.title)){status.textContent='Bitte Kommune und Projektname angeben.';return}
  if(!save([p,...projects.filter(x=>x.id!==p.id)]))return
  editor.hidden=true;editing='';draw(p.id)
 }
 function show(box,p){
  box.replaceChildren()
  if(!startCases.savedItems){add(box,'p','Vorgänge werden geladen …');return}
  const {cases,money,group}=rrOwnHits(p,startCases.savedItems(),rrProjects.records)
  const euro=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'})
  const actions=add(box,'div')
  button(actions,'Bearbeiten',()=>edit(p))
  button(actions,'Löschen',()=>{
   if(confirm('Eigenes Projekt „'+p.title+'“ mit seinen Zuordnungen löschen?')&&save(projects.filter(x=>x.id!==p.id))){
    watch.forget(p.id)
    if(editing===p.id){editor.hidden=true;editing=''}
    draw()
   }
  })
  add(box,'p','Automatische Vorschläge sind keine Belege für eine Zahlung zu einem Beschluss. Bestätigungen gelten nur für dein Projekt.')
  const hidden=add(box,'details')
  const hiddenTitle=add(hidden,'summary')
  function item(parent,x,title,content){
   const line=add(p.votes[x.id]===-1?hidden:parent,'div')
   line.className='rrStation'
   add(line,'small',(p.votes[x.id]===1?'Von dir bestätigt':'Vorschlag')+' · '+x.why)
   add(line,'b',title)
   content(line)
   function vote(value){
    const changed={...p,votes:{...p.votes,[x.id]:value}}
    if(save(projects.map(q=>q.id===p.id?changed:q))){
     p.votes=changed.votes;watch.update(projects);show(box,p)
     if(value===0&&hidden.open)box.lastElementChild.open=true
    }
   }
   if(p.votes[x.id]===-1)button(line,'Wieder anzeigen',()=>vote(0))
   else{
    button(line,p.votes[x.id]===1?'Bestätigung entfernen':'Bestätigen',()=>vote(p.votes[x.id]===1?0:1))
    button(line,'Ausblenden',()=>vote(-1))
   }
  }
  const visible=xs=>xs.filter(x=>p.votes[x.id]!==-1).length
  add(box,'h3','Investitionspositionen · '+visible(money))
  if(!money.length)add(box,'p','Keine passende Einzelposition in den erfassten Abschlüssen.')
  for(const x of money)item(box,x,x.year+' · '+x.title,line=>{
   add(line,'p','Plan '+euro(x.plan/100)+' · Ist '+euro(x.actual/100))
   const a=add(line,'a','Abschluss · Seite '+x.page+' ↗')
   a.href=x.url+'#page='+x.page;a.target='_blank';a.rel='noopener noreferrer'
  })
  const groups=startBudget.projectPlans?.(p.city,group)||[]
  if(groups.length){
   const d=add(box,'details')
   add(d,'summary','Haushaltskontext · '+groups.length+' Produktgruppen')
   add(d,'p','Ordentlicher Planaufwand der gesamten Produktgruppe. Diese Beträge sind keine Projektkosten.')
   for(const g of groups){
    add(d,'b',g.label)
    add(d,'p',g.values.map(([year,v])=>year+' · '+euro(v)).join(' / '))
   }
   button(d,'Zum Kommunalprofil →',()=>startBudget.place(groups[0].city))
  }
  add(box,'h3','Vorgänge · '+visible(cases))
  if(!cases.length)add(box,'p','Keine passenden Vorgänge. Prüfe Suchbegriffe und Aktenzeichen.')
  for(const x of cases)item(box,x,x.r.title,line=>{
   add(line,'p',[x.r.first?.split('-').reverse().join('.')||x.r.period,x.r.ref,x.r.state].filter(Boolean).join(' · '))
   button(line,'Vorgang öffnen →',()=>startCases.openSaved(x.id,'Mein Projekt · '+p.title))
  })
  hidden.hidden=hidden.children.length===1
  hiddenTitle.textContent='Ausgeblendet · '+(hidden.children.length-1)
  box.append(hidden)
 }
 function draw(open){
  list.replaceChildren()
  for(const p of projects){
   const d=add(list,'details');d.dataset.project=p.id
   add(d,'summary',p.city+' · '+p.title)
   const box=add(d,'div')
   d.ontoggle=()=>{if(d.open)show(box,p)}
   d.open=p.id===open
  }
  list.hidden=!projects.length
  watch.update(projects)
 }
 try{
  original=localStorage.getItem(key)
  projects=JSON.parse(original||'[]')
  if(!Array.isArray(projects)||projects.some(p=>!p||!p.votes||!['title','city','keywords','refs','id'].every(k=>typeof p[k]==='string')))throw Error()
  // Migrate matching 2.8 receipts while the original amounts are still known.
  let migrated=false
  for(const p of projects){
   if(!Object.keys(p.votes).some(k=>k.startsWith('m')))continue
   for(const x of rrOwnHits(p,[],rrProjects.records).money){
    if(Object.hasOwn(p.votes,x.oldId)){
     p.votes[x.id]??=p.votes[x.oldId]
     delete p.votes[x.oldId]
     migrated=true
    }
   }
  }
  if(migrated)save(projects)
  draw()
 }catch{original=undefined;projects=[];status.textContent='Lokale Projekte konnten nicht geladen werden.'}
 // Local suggestions only. Never feed personal project names to public exports.
 rrOwnProjects.suggestions=(city,title,ref)=>projects.filter(p=>
  rrProjectTown(p.city)===rrProjectTown(city)&&rrOwnMatch(p).reason(title,ref)
 ).map(p=>p.title)
 rrOwnProjects.fromResearch=(title,town)=>{
  document.getElementById('homeTab').click()
  edit({title:title.slice(0,120),city:town||picker.value})
  root.scrollIntoView({block:'start'})
 }
 rrOwnProjects.ready=()=>{watch.update(projects);for(const d of list.querySelectorAll(':scope>details[open]'))d.ontoggle()}
}
