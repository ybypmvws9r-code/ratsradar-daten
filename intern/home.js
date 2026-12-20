// Only opaque local identifiers are retained for results, never titles or source URLs.
function rrFingerprint(parts){
 const s=JSON.stringify(parts)
 let a=2166136261,b=5381
 for(let i=0;i<s.length;i++){
  const n=s.charCodeAt(i)
  a=Math.imul(a^n,16777619)
  b=Math.imul(b,33)^n
 }
 return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)
}
function rrPersonal(){
 if(rrPersonal.state)return rrPersonal.state
 const defaults=['Klimaschutz','Kinderbetreuung','Haushalt']
 let persistent=true
 function read(name,fallback){
  try{
   const v=JSON.parse(localStorage.getItem('rr20-'+name))
   if(Array.isArray(v)&&v.every(s=>typeof s==='string'))return v
  }catch{persistent=false}
  return fallback
 }
 function write(name,value){
  try{localStorage.setItem('rr20-'+name,JSON.stringify(value))}
  catch{persistent=false}
  const msg=document.getElementById('homeStorage')
  if(msg&&!persistent){msg.parentElement.open=true;msg.textContent='Speichern blockiert. Änderungen gelten nur bis zum Schließen der Seite.'}
 }
 return rrPersonal.state={read,write,saved:new Set(read('saved',[])),topics:new Set(read('topics',defaults))}
}
function rrRow(r){
 return {city:r[0],title:r[3],date:r[8]||String(r[4]),url:r[5],id:'r'+rrFingerprint([r[0],r[2],r[3],r[5],r[8]||r[4]])}
}
function rrDocument(r,name,url){
 return {city:r[0],title:(name||'PDF')+' · '+r[3],date:r[8]||String(r[4]),url,id:'p'+r[4]+'-'+rrFingerprint([url,r[0],r[3]])}
}
function rrCase(r){
 const url=r.url||r.timeline?.at(-1)?.url
 return {city:r.city,title:r.title,date:r.first||String(r.period||''),url,id:'c'+rrFingerprint([r.city,r.ref,r.title,url])}
}
function rrMark(node,item){
 const s=rrPersonal(),button=document.createElement('button')
 button.type='button';button.className='rrMark';button.dataset.save=item.id
 button.innerHTML='<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24"><path d="M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none"/></svg>'
 function paint(b){
  const on=s.saved.has(item.id)
  b.title=on?'Aus Merkliste entfernen':'Merken'
  b.setAttribute('aria-pressed',String(on))
  b.setAttribute('aria-label',(on?'Aus Merkliste entfernen – ':'Merken – ')+item.title)
 }
 paint(button)
 button.onclick=()=>{
  if(s.saved.has(item.id))s.saved.delete(item.id);else s.saved.add(item.id)
  s.write('saved',[...s.saved])
  document.querySelectorAll('[data-save="'+item.id+'"]').forEach(paint)
  s.refreshSaved?.()
 }
 node.append(button)
 if(item.id.startsWith("r")&&!node.closest(".homeEntry"))rrProjectLink(node,item.city,item.title)
}
function startHome({calendarFeeds,ft,data,topics,rules,budgets,labels,cities,all,go,select,today,fmt,esc,link}){
 const el=id=>document.getElementById(id)
 const root=document.createElement('section'),tab=document.createElement('button')
 root.id='home20';root.hidden=true;tab.id='homeTab';tab.textContent='Mein RatsRadar'
 tab.setAttribute('aria-pressed','false')
 el('tabs').prepend(tab);el('extraPage').before(root)
 const state=rrPersonal()
 let town=select.value
 const choices=rules.map(([name])=>name).sort((a,b)=>a.localeCompare(b,'de'))
 const money=n=>n.toLocaleString('de-DE')+' €'
 const date=d=>d?.length===10?fmt(d):d
 const heading=new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date())
 root.innerHTML=`<header><div><small>LANDKREIS ESSLINGEN · MEIN BEREICH</small>
 <h1>Mein RatsRadar</h1><span>${heading}</span></div>
 <svg viewBox="0 0 310 136" aria-hidden="true">
 <circle cx="221" cy="72" r="52" fill="#ffda8b"/>
 <path fill="#438c7a" d="M0 121Q61 63 132 95T310 66V136H0"/>
 <path fill="#0b403e" d="M0 133L68 106 151 121 310 89V136H0"/>
 <path fill="#f3c88a" d="M43 120V79H107V120M119 120V66H207V120M218 120V87H270V120"/>
 <path fill="#bc6946" d="M34 79L57 55H94L115 79M108 66L128 45H192L216 66M209 87L243 58L278 87"/>
 <path fill="#f9e3b2" d="M141 118V39L163 17L185 39V118M220 118V87L243 66L267 87V118"/>
 <path fill="#093f3d" d="M134 41L163 10L192 41M151 121V99a12 12 0 0 1 24 0v22M236 120V100h13v20"/>
 <path stroke="#124f49" stroke-width="6" stroke-dasharray="6 7" d="M53 91H102M53 106H102M125 78H139M188 78H201M125 96H139M188 96H201"/>
 <circle cx="163" cy="57" r="12" fill="#0c4945"/><path stroke="#ffe0a6" stroke-width="2.5" fill="none" d="M163 49V57L169 61"/>
 <g fill="#94ceaa"><ellipse cx="22" cy="101" rx="12" ry="20"/><ellipse cx="290" cy="95" rx="14" ry="26"/></g>
 <path stroke="#073e3b" stroke-width="4" d="M22 104V124M290 98V121M30 121H296"/>
 <circle cx="82" cy="33" r="26" fill="#124e4b" stroke="#9bd1b8" stroke-width="2"/>
 <g fill="none" stroke="#9bd1b8"><circle cx="82" cy="33" r="16"/><path d="M82 8V58M57 33H107"/></g>
 <path fill="#76bda6" d="M82 33V8Q95 9 102 18Z"/><circle cx="94" cy="24" r="4" fill="#ffdb85"/>
 </svg></header>
 <div class="homeTools"><label>Meine Kommune<select id="homeCity"></select></label>
 <button id="homePrefs" aria-expanded="false" aria-controls="homeChoices">Meine Themen</button>
 <button id="homeCommittees" hidden aria-expanded="false" aria-controls="homeBodies">Meine Ausschüsse</button>
 <button id="nbPrefs" aria-expanded="false" aria-controls="nbChoices" hidden>Meine Nachbarn</button>
 <button id="homeProjectJump">Meine Projekte</button><button id="homeMotionJump">Meine Anträge</button><button id="homeJump">Merkliste</button></div>
 <div id="homeChoices" hidden><p>Wähle die Themen für deine Übersicht. Die Zuordnung folgt dem Themenradar.</p><div></div><button id="homeDone">Fertig</button></div>
 <div id="homeBodies" hidden><p>Wähle Ausschüsse und weitere Gremien aus dem Sitzungskalender. Der Gemeinderat bleibt dabei. Ohne Auswahl werden alle Gremien berücksichtigt.</p><div></div>
 <button id="bodiesDone">Fertig</button> <button id="bodiesClear">Auswahl löschen</button></div>
 <div id="nbChoices" class="neighbor" hidden></div>
 <article id="homeMonitor" hidden></article>
 <div id="homeGrid"></div>
 <div id="homeCards">
 <article id="homeProjects"></article>
 <article id="homeMotions"></article>
 <article id="homeSaved" tabindex="-1"></article>
 </div>
 <details class="homePrivacy"><summary>Persönliche Einstellungen und Datenschutz</summary>
 <p id="homeStorage">Kommune, Themen, Ausschüsse, Nachbarn, Merkliste und Vergleichsstand bleiben in diesem Browserprofil. Auf gemeinsam genutzten Geräten können andere mit Zugang zum RatsRadar sie sehen. Es gibt keine Synchronisierung.</p>
 <button id="homeClear">Persönliche Einstellungen löschen</button></details>`
 const privacy=root.querySelector('.homePrivacy')
 privacy.hidden=root.hidden
 el('rrInfo').prepend(privacy)
 const skyline=root.querySelector('header svg'),defaultArt=skyline.innerHTML
 const picker=el('homeCity')
 for(const city of cities)picker.add(new Option(city,city))
 picker.value=town
 rrMotions.picker=picker;rrMotions()
 rrOwnProjects(picker,{ft,all,go})
 const panels=el('homeGrid')
 const available=new Map(),seen=new Map()
 const records=data.filter(r=>r[8]&&r[8]<=today&&r[1]!=='Nur Tagesordnungstitel').sort((a,b)=>b[8].localeCompare(a[8]))
 const recentEvents=(rrEvidence.events||[]).slice().sort((a,b)=>b.m.day.localeCompare(a.m.day))
 function entry(e){
  return {city:e.city,date:e.m.day,title:e.title,url:e.x[3]||e.m.url,
   id:'e'+rrFingerprint([e.city,e.m.url,e.nr,e.title]),state:e.state,meeting:e.m}
 }
 function button(parent,title,action){
  const b=document.createElement('button')
  b.type='button';b.textContent=title;b.onclick=action;parent.append(b)
  return b
 }
 function panel(title,wide=false){
  const a=document.createElement('article')
  if(wide)a.className='homeWide'
  a.innerHTML='<h2>'+esc(title)+'</h2>'
  panels.append(a);return a
 }
 function note(parent,text){
  const p=document.createElement('p');p.textContent=text;parent.append(p)
 }
 function show(item,parent){
  const line=document.createElement('div')
  line.className='homeEntry'
  line.innerHTML=`<div><small>${[item.city,date(item.date),item.state].filter(Boolean).map(esc).join(' · ')}</small></div>`
  const info=line.firstChild
  if(item.meeting)button(info,item.title,()=>go(item.meeting)).className='homeLink'
  else if(item.id.startsWith('c'))button(info,item.title,()=>startCases.openSaved(item.id)).className='homeLink'
  else info.insertAdjacentHTML('beforeend',link(item.url,item.title))
  rrMark(line,item);parent.append(line)
 }
 function feed(parent,items,limit=3){
  let n=0
  function page(){
   items.slice(n,n+limit).forEach(item=>show(item,parent))
   n+=limit
   if(n<items.length)button(parent,'Weitere anzeigen',e=>{e.currentTarget.remove();page()})
  }
  page()
 }
 function saved(){
  const box=el('homeSaved')
  el('homeJump').textContent='Merkliste · '+state.saved.size
  box.innerHTML='<h2>Meine Merkliste</h2>'
  if(!state.saved.size){note(box,'Mit dem Lesezeichen speicherst du Fundstellen aus der Recherche, den Vorgängen und deiner Übersicht.');return}
  if(!available.size){
   for(const r of data){const v=rrRow(r);available.set(v.id,v)}
   for(const e of recentEvents){const v=entry(e);available.set(v.id,v)}
  }
  if([...state.saved].some(id=>id.startsWith('c')&&!available.has(id))){
   for(const c of startCases.savedItems()){const v=rrCase(c);available.set(v.id,v)}
  }
  if([...state.saved].some(id=>id.startsWith('p')&&!available.has(id))){
   for(const item of ft.savedDocuments(state.saved))available.set(item.id,item)
  }
  for(const id of [...state.saved].reverse()){
   const project=rrProjects().find(p=>p.id===id)
   if(project){
    const row=document.createElement('div')
    row.className='rrStation'
    const changed=startCases.savedItems&&state.read('seen-'+id,[])[0]!==rrProjectData(project).stamp
    note(row,project.city+' · '+(changed?'Projekt geändert':'Gemerktes Projekt'))
    button(row,project.title+' →',()=>rrProjects.open(project))
    box.append(row)
    continue
   }
   if(available.has(id))show(available.get(id),box)
   else{
    const p=document.createElement('p');p.textContent='Fundstelle im aktuellen Stand nicht verfügbar. '
    const year=/^p(202[2-5])-/.exec(id)?.[1]
    if(year&&ft.yearInfo(year)){
     p.textContent='Gemerkte PDF · '+year+' '
     button(p,'Archiv laden',async e=>{
      const btn=e.currentTarget
      btn.disabled=true
      try{await ft.includeYear(year);saved()}catch{btn.disabled=false;btn.textContent='Erneut versuchen'}
     })
    }
    button(p,'Entfernen',()=>{state.saved.delete(id);state.write('saved',[...state.saved]);saved()})
    box.append(p)
   }
  }
 }
 state.refreshSaved=()=>{if(!root.hidden)saved()}
 document.addEventListener('rr-current-loaded',state.refreshSaved)
 document.addEventListener('rr-archive-loaded',state.refreshSaved)
 const committees=el('homeCommittees'), options=el('homeBodies')
 const selectedByTown=new Map()
 const council=name=>/^Gemeinderat\b/i.test(name)
 const bodyName=name=>name.replace(/^Technischen Ausschusses/,'Technischer Ausschuss').replace(/^Gemeinsamen Ausschusses/,'Gemeinsamer Ausschuss').replace(/^Ausschusses /,'Ausschuss ')
 function toggleBodies(open){
  options.hidden=!open
  committees.setAttribute('aria-expanded',String(open))
  if(open)prefs(false)
 }
 committees.onclick=()=>toggleBodies(options.hidden)
 el('bodiesDone').onclick=()=>{toggleBodies(false);committees.focus()}
 function setupBodies(){
  toggleBodies(false)
  const names=[...new Set(all.filter(m=>m.c===town&&m.body&&!council(m.body)).map(m=>m.body))].sort((a,b)=>a.localeCompare(b,'de'))
  committees.hidden=!names.length
  if(!selectedByTown.has(town))selectedByTown.set(town,new Set(state.read('bodies-'+town,[])))
  const selected=selectedByTown.get(town)
  const list=options.querySelector('div')
  list.replaceChildren()
  for(const name of names){
   const label=document.createElement('label'),input=document.createElement('input')
   input.type='checkbox';input.checked=selected.has(name)
   input.onchange=()=>{
    if(input.checked)selected.add(name);else selected.delete(name)
    state.write('bodies-'+town,[...selected]);render()
   }
   label.append(input,' '+bodyName(name));list.append(label)
  }
  el('bodiesClear').onclick=()=>{
   selected.clear();state.write('bodies-'+town,[])
   list.querySelectorAll('input').forEach(box=>box.checked=false);render()
  }
 }
 function showBodies(names,meetings){
  if(!names.length)return
  const box=panel('Meine Ausschüsse',true)
  for(const name of names){
   const rows=meetings.filter(m=>m.body===name)
   const upcoming=rows.find(m=>m.day>=today)
   const meeting=upcoming||rows.at(-1)
   const row=document.createElement('div'),info=document.createElement('div')
   row.className='homeEntry'
   const title=document.createElement('strong')
   title.textContent=bodyName(name);info.append(title)
   note(info,(upcoming?'Nächster Termin':'Kein kommender Termin erfasst · Letzte Sitzung')+' · '+fmt(meeting.day)+(meeting.time?' · '+meeting.time+' Uhr':''))
   row.append(info)
   button(row,'Sitzung öffnen →',()=>go(meeting))
   box.append(row)
  }
 }
 function render(){
  if(skyline.dataset.city!==town){
   skyline.innerHTML=rrTownHall(town)||defaultArt
   skyline.dataset.city=town
  }
  panels.replaceChildren()
  const meetings=all.filter(m=>m.c===town)
  const chosen=[...selectedByTown.get(town)].filter(n=>meetings.some(m=>m.body===n)).sort((a,b)=>a.localeCompare(b,'de'))
  committees.textContent='Meine Ausschüsse'+(chosen.length?' · '+chosen.length:'')
  const next=meetings.find(m=>m.day>=today&&(!chosen.length||council(m.body)||chosen.includes(m.body)))
  const session=panel('Meine nächste Sitzung')
  if(next){
   const parts=next.day.split('-')
   const month=new Intl.DateTimeFormat('de-DE',{month:'short',timeZone:'UTC'}).format(new Date(next.day))
   session.insertAdjacentHTML('beforeend',`<div class="homeDate"><span><strong>${parts[2]}</strong>${month} ${parts[0]}</span><div><b>${esc(next.body)}</b><br>${esc(next.time?next.time+' Uhr':'Uhrzeit offen')} · ${esc(next.place||'Ort offen')}</div></div>`)
   if(next.items?.length){
    const ul=document.createElement('ul')
    for(const x of next.items.slice(0,3)){
     const li=document.createElement('li');li.textContent=x[1];ul.append(li)
    }
    session.append(ul)
   }else note(session,'Noch keine öffentlichen Tagesordnungspunkte erfasst.')
  }else note(session,'Keine kommende Sitzung für diese Auswahl erfasst. Bitte prüfe den kommunalen Kalender.')
  const actions=document.createElement('div')
  actions.className='rrDateActions';session.append(actions)
  button(actions,next?'Sitzung öffnen →':'Sitzungen öffnen →',()=>{
   if(next)go(next);else startCalendar.place(town)
  })
  rrCalendarButton(session,next)
  const feeds=calendarFeeds[town]?.feeds
  rrSubscriptions(session,feeds,chosen.length?[...Object.keys(feeds||{}).filter(council),...chosen]:[])
  const budget=panel('Mein Haushalt · Plan 2026')
  const latest=startBudget.latest(town)
  const plan=budgets.find(b=>b.name===town)
  if(plan?.total){
   budget.insertAdjacentHTML('beforeend',`<p>Ordentlicher Gesamtaufwand <b>${money(plan.total)}</b></p>`)
   const high=Object.entries(plan.values).filter(([code,v])=>labels[code]&&v[0]>0).sort((a,b)=>b[1][0]-a[1][0]).slice(0,3)
   for(const [code,[value]] of high){
    budget.insertAdjacentHTML('beforeend',`<div class="homeBar">${esc(labels[code])}<b>${money(value)}</b><i style="width:${100*value/high[0][1][0]}%"></i></div>`)
   }
   note(budget,plan.status||'Planwerte, keine Ist-Ausgaben.')
  }else note(budget,latest===2026?'Nur einzelne Ansätze erfasst.':latest?'Keine Planwerte für 2026 erfasst. Letzte verfügbare Werte von '+latest+'.':'Für diese Kommune sind keine vergleichbaren Planwerte erfasst.')
  button(budget,latest?'Kommunalprofil '+latest+' öffnen →':'Datenabdeckung ansehen →',()=>startBudget.place(town))
  showBodies(chosen,meetings)
  startBorder.home?.()
  const local=records.filter(r=>r[0]===town)
  const localItems=local.map(rrRow)
  const votes=recentEvents.filter(e=>e.city===town).map(entry)
  const news=panel('Was ist neu?',true)
  const townKey='seen-'+town
  if(!seen.has(town)){
   const last=state.read(townKey,[])
   seen.set(town,new Set(last))
   state.write(townKey,['baseline',...localItems.map(i=>i.id),...votes.map(i=>i.id+i.state)])
  }
  const last=seen.get(town)
  const changed=last.size?[...votes.filter(i=>!last.has(i.id+i.state)),...localItems.filter(i=>!last.has(i.id))]:[...votes,...localItems]
  changed.sort((a,b)=>b.date.localeCompare(a.date))
  const unique=[...new Map(changed.map(v=>[v.date+v.title,v]).reverse()).values()].reverse()
  note(news,!localItems.length&&!votes.length?'Keine datierten Einträge erfasst.':!last.size?'Aktuelle Beratungen und Vorlagen. Ab dem nächsten Besuch siehst du hier neue Fundstellen und geänderte Ergebnisse.':unique.length?unique.length+' neue oder geänderte Fundstellen seit deinem letzten Besuch.':'Seit deinem letzten Besuch sind keine neuen Fundstellen oder geänderten Ergebnisse erfasst.')
  feed(news,last.size?unique:unique.slice(0,3))
  button(news,'Alle Einträge durchsuchen →',()=>{el('searchTab').click();el('reset').click();el('city').value=town;el('city').dispatchEvent(new Event('change',{bubbles:true}))})
  const my=panel('Meine Themen'),others=panel('In anderen Kommunen')
  const follows=r=>topics.get(r)?.some(t=>state.topics.has(t))
  const hits=local.filter(follows)
  if(state.topics.size)note(my,[...state.topics].join(' · '))
  if(hits.length)feed(my,hits.slice(0,15).map(rrRow))
  else note(my,state.topics.size?'Keine datierten Treffer zu diesen Themen.':'Wähle oben deine Themen aus.')
  const outcomes=recentEvents.filter(e=>e.city!==town&&rules.some(([name,re])=>state.topics.has(name)&&re.test(e.title)))
  if(outcomes.length){
   note(others,'Beratungen mit dokumentiertem Ergebnis zu deinen Themen in den letzten 90 Tagen.')
   feed(others,outcomes.slice(0,15).map(entry))
  }else note(others,'Keine passenden Ergebnisse im aktuellen Kalenderauszug.')
  saved()
 }
 function prefs(open){
  if(open)toggleBodies(false)
  el('homeChoices').hidden=!open
  el('homePrefs').setAttribute('aria-expanded',String(open))
  el('homePrefs').textContent='Meine Themen · '+state.topics.size
 }
 for(const name of choices){
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.checked=state.topics.has(name)
  input.onchange=()=>{
   if(input.checked)state.topics.add(name);else state.topics.delete(name)
   state.write('topics',[...state.topics]);prefs(true);render()
  }
  label.append(input,' '+name);el('homeChoices').querySelector('div').append(label)
 }
 startBorder({state,el,fmt,esc,today,rules,data}).catch(()=>{el('nbChoices').hidden=false;el('nbChoices').textContent='Nachbardaten konnten nicht geladen werden.'})
 prefs(false)
 el('homePrefs').onclick=()=>prefs(el('homeChoices').hidden)
 el('homeDone').onclick=()=>{prefs(false);el('homePrefs').focus()}
 el('homeJump').onclick=()=>el('homeSaved').focus()
 el('homeClear').onclick=()=>{
  if(!confirm('Kommune, Themen, Ausschüsse, Nachbarn, Merkliste, eigene Projekte, alle Antragsentwürfe und Vergleichsstände in diesem Browser löschen?'))return
  try{
   for(const k of Object.keys(localStorage))if(k.startsWith('rr20-')||k==='rr-town')localStorage.removeItem(k)
  }catch{}
  location.reload()
 }
 picker.onchange=()=>{town=picker.value;select.value=town;select.onchange();setupBodies();render()}
 select.addEventListener('change',()=>{town=picker.value=select.value;setupBodies()})
 el('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  root.hidden=b!==tab;tab.setAttribute('aria-pressed',String(b===tab))
  for(const panel of el('rrInfo').querySelectorAll('.homePrivacy,.homeDirectory'))panel.hidden=root.hidden
  if(root.hidden)return
  for(const id of ['trends','searchPage','fr','extraPage','hh100','md97','ask11','session12','cases16'])el(id).hidden=true
  for(const t of el('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
  setupBodies();render()
 })
}
// Original pavilion illustrations for the personal header, in a 310 × 136 viewBox.
function rrTownHall(town){
 const ink='#083e3c',clay='#a74732',cream='#ffe7b5',gold='#ffd17c'
 const path=(d,c)=>`<path d="${d}" fill="${c}"/>`
 const line=(d,c,w=2)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none"/>`
 const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
 const repeat=(n,x,step,draw)=>Array.from({length:n},(_,i)=>draw(x+i*step)).join('')
 const clock=(x,y,r)=>dot(x,y,r+2,ink)+dot(x,y,r,gold)+line(`M${x} ${y-r+1}v${r-1}l4 2`,ink,1.8)
 const windows=(n,x,y,gap,shade)=>repeat(n,x,gap,a=>
  `<g transform="translate(${a} ${y})">`+(shade?path('M-9 0h18v12H-9z',shade):'')+
  path('M-5 -1h10v14H-5z',cream)+path('M-4 0h8v12H-4z',ink)+line('M0 0v12M-4 4h8',cream,1.1)+'</g>')
 const cupola=(x,y)=>`<g transform="translate(${x} ${y})">`+path('M-6 0v-14H6V0',cream)+path('M-8 -14L0 -24L8 -14M-3 -4v-7a3 3 0 0 1 6 0v7',ink)+dot(0,-24,1.8,gold)+'</g>'
 // Reusable façade details. Coordinates are in the same viewBox as the pilot towns.
 const white='#fff0d3',stone='#cbad84',wood='#773d31',slate='#345357',blue='#78b5ad'
 const rect=(x,y,w,h,c)=>path(`M${x} ${y}h${w}v${h}h-${w}Z`,c)
 const door=(x,y=99,w=16)=>rect(x-w/2,y,w,120-y,ink)+line(`M${x} ${y}V120`,stone,1.5)
 const arch=x=>path(`M${x-10} 120v-12a10 10 0 0 1 20 0v12`,ink)
 const eaves=(x,w,y,roof,wall,cap=clay,inset=22)=>rect(x,y,w,120-y,wall)+
  path(`M${x-5} ${y}l${inset} -${roof}h${w+10-2*inset}l${inset} ${roof}Z`,cap)+rect(x-5,y,w+10,3,ink)
 const gable=(x,w,y,top,wall,trim=wood)=>path(`M${x-w/2} 120V${y}L${x} ${top}L${x+w/2} ${y}V120`,wall)+
  line(`M${x-w/2-4} ${y+4}L${x} ${top}L${x+w/2+4} ${y+4}`,trim,5)
 const timber=(x,w,y,n,color=wood)=>repeat(n,0,1,i=>{
  const a=x+i*w/n,b=x+(i+1)*w/n
  return line(`M${a} ${y}H${b}v19H${a}v-19l${b-a} 19`,color,2.4)
 })
 const halfHouse=(x,wall,beams,roof)=>path(`M${x} 12l83 21l45 34v53h-75V65`,roof)+
  rect(x+52,66,76,54,stone)+windows(4,x+62,73,18)+windows(4,x+62,98,18)+
  gable(x,104,64,12,wall,ink)+timber(x-52,104,65,6,beams)+timber(x-52,104,84,6,beams)+
  timber(x-33,66,46,4,beams)+line(`M${x-19} 33h38M${x} 17V65`,beams,3)+
  windows(3,x-22,49,22)+windows(4,x-39,69,26)+windows(4,x-39,87,26)+door(x,104)
 const glass=(x,y,w,h,n)=>rect(x,y,w,h,ink)+repeat(n,x+2,w/n,a=>rect(a,y+2,w/n-4,h-4,blue))
 const dormers=(x,n,y,d)=>repeat(n,x,d,a=>path(`M${a-9} ${y}l9 -8l9 8v12h-18Z`,wood)+windows(1,a,y,0))
 const houses={
  'Aichwald':()=>eaves(40,150,55,26,white,slate,8)+dormers(62,4,37,35)+windows(7,53,62,20)+windows(7,53,83,20)+
   rect(190,72,81,48,stone)+glass(193,76,76,21,6)+glass(193,101,76,19,6)+door(113)+rect(92,99,42,4,slate),
  'Altbach':()=>eaves(63,184,61,36,'#d58b68',wood,40)+cupola(155,28)+windows(7,80,69,25)+windows(7,80,98,25)+
   gable(155,64,60,39,'#e4a178',cream)+clock(155,55,7)+windows(3,137,69,18)+arch(155)+rect(122,89,66,3,cream),
  'Altdorf':()=>gable(91,75,69,29,stone,slate)+glass(56,73,72,47,5)+gable(223,70,62,26,gold,slate)+glass(190,67,65,53,6)+
   path('M116 120V55L202 34V120',cream)+line('M115 55L203 34V120',slate,4)+glass(121,87,77,33,5)+rect(124,76,44,3,ink),
  'Altenriet':()=>glass(183,54,65,66,5)+gable(119,134,69,13,white,slate)+windows(2,109,54,20)+glass(74,76,90,44,6)+
   rect(74,95,90,3,white)+door(119)+rect(189,79,59,5,clay),
  'Bempflingen':()=>eaves(54,198,49,25,white,clay,11)+rect(79,26,146,11,slate)+
   windows(10,65,56,20,blue)+windows(10,65,79,20,blue)+glass(56,100,168,20,9)+door(239),
  'Beuren':()=>cupola(134,26)+halfHouse(134,cream,wood,slate)+rect(81,100,106,20,gold)+arch(134)+
   line('M85 101l17 19M183 101l-17 19M84 101h100',wood,4)+clock(134,37,6),
  'Bissingen an der Teck':()=>gable(214,74,57,20,white,slate)+rect(58,54,122,66,cream)+
   path('M50 54L83 20H214L176 54Z',clay)+glass(61,56,115,23,9)+windows(5,73,93,20)+
   glass(205,51,17,57,1)+door(189,93)+line('M58 78H177L194 95',slate,5),
  'Dettingen u.T.':()=>rect(62,28,186,92,white)+rect(57,24,196,6,slate)+glass(68,36,174,19,16)+glass(68,64,174,19,16)+
   glass(70,95,170,25,8)+repeat(4,64,59,x=>rect(x,91,5,29,stone))+rect(159,86,60,4,ink)+
   path('M91 120l-9 -10h55l-9 10',stone)+dot(110,103,7,blue),
  'Erkenbrechtsweiler':()=>eaves(77,156,49,24,white,clay)+dormers(103,3,33,52)+windows(6,90,56,26,blue)+
   windows(6,90,77,26,blue)+windows(6,90,100,26)+door(155,96,23)+path('M133 97l22 -9l22 9',clay),
  'Filderstadt':()=>eaves(68,174,67,48,cream,wood,27)+dormers(103,3,46,52)+timber(68,174,70,9)+
   windows(6,82,73,29)+rect(68,90,174,30,stone)+windows(6,82,98,29)+door(111,68)+
   path('M90 120V80H113L202 120',ink)+line('M92 66H114L202 107V120M140 79v16M164 90v16',clay,4),
  'Frickenhausen':()=>gable(99,94,77,55,slate,ink)+glass(56,82,86,38,7)+gable(190,126,56,21,slate,cream)+
   glass(137,65,106,55,8)+rect(136,88,108,4,stone)+door(190,92,25)+rect(155,57,70,4,cream),
  'Hochdorf':()=>eaves(46,218,58,37,cream,wood,13)+dormers(75,5,36,40)+windows(9,59,66,24,wood)+windows(9,59,95,24,wood)+
   door(155,90)+rect(151,57,8,63,stone)+rect(45,86,220,3,wood),
  'Holzmaden':()=>halfHouse(121,white,wood,clay)+rect(115,9,10,14,wood)+windows(1,121,31,0)+line('M174 68h74M174 91h74M196 68v52M227 68v52',wood,3),
  'Leinfelden-Echterdingen':()=>eaves(78,154,66,39,cream,slate,18)+cupola(155,28)+dormers(106,3,47,49)+timber(78,154,69,8)+
   windows(6,91,72,26)+rect(78,89,154,31,stone)+windows(6,91,98,26)+arch(155)+clock(155,27,6),
  'Lenningen':()=>eaves(70,170,64,39,'#d7845e',slate,17)+cupola(213,34)+dormers(104,3,43,38)+windows(7,83,71,24)+
   rect(70,91,170,29,cream)+windows(7,83,98,24)+arch(155)+line('M155 66V99',cream,3),
  'Lichtenwald':()=>eaves(63,184,64,33,white,clay,17)+cupola(187,35)+dormers(95,2,46,49)+windows(7,76,70,26,slate)+
   windows(7,76,98,26)+rect(169,61,33,59,gold)+clock(185,75,8)+door(185),
  'Neckartailfingen':()=>halfHouse(113,slate,cream,clay)+rect(60,85,106,35,white)+windows(4,74,94,25)+door(112,101),
  'Neckartenzlingen':()=>gable(168,114,52,15,cream,slate)+windows(1,168,33,0)+windows(5,128,56,20)+windows(5,128,79,20)+
   glass(112,99,110,21,8)+rect(81,34,32,86,clay)+glass(86,40,22,80,2)+rect(76,92,152,5,wood),
  'Neidlingen':()=>eaves(84,142,68,44,white,clay,4)+cupola(112,30)+dormers(141,3,47,30)+timber(84,142,70,8)+
   windows(6,96,73,24)+arch(109)+arch(201)+door(155,99)+clock(155,96,5),
  'Neuhausen a.d.F.':()=>glass(213,54,50,66,4)+halfHouse(145,white,'#ae7933',slate)+rect(93,92,104,28,white)+arch(145)+
   windows(2,104,97,15)+windows(2,171,97,15)+windows(1,145,30,0),
  'Oberboihingen':()=>gable(93,80,70,30,white,slate)+gable(220,85,66,26,cream,slate)+windows(3,69,76,24)+
   windows(3,194,71,26)+glass(128,70,64,50,5)+rect(125,65,70,5,clay)+door(94)+door(223),
  'Ohmden':()=>eaves(79,152,49,29,cream,wood,13)+timber(79,152,51,8)+windows(6,90,54,26,wood)+
   timber(79,152,71,8)+windows(6,90,74,26,wood)+rect(79,92,152,28,stone)+arch(155)+windows(2,100,97,110),
  'Owen':()=>eaves(58,194,56,28,'#e0ad5b',wood,16)+cupola(155,30)+clock(155,29,7)+windows(7,77,65,26,ink)+
   windows(7,77,95,26,ink)+arch(155)+path('M135 87l20 -8l20 8',clay),
  'Plochingen':()=>halfHouse(125,'#efbe8e','#853827',slate)+windows(1,125,30,0)+rect(73,101,104,19,wood)+
   repeat(4,86,26,arch)+line('M177 66h76M177 91h76M201 66v54M226 66v54',wood,4),
  'Schlaitdorf':()=>cupola(148,26)+gable(148,128,78,15,cream,slate)+timber(84,128,78,7,slate)+timber(104,88,59,5,slate)+
   timber(123,50,40,3,slate)+windows(4,100,81,32)+windows(3,120,62,28)+windows(1,148,42,0)+rect(84,98,128,22,stone)+door(187),
  'Weilheim a. d. Teck':()=>eaves(60,190,62,34,white,wood,28)+cupola(155,31)+windows(7,77,70,26,slate)+
   repeat(6,78,31,arch)+rect(60,87,190,4,stone)+rect(119,56,72,6,stone)+clock(155,50,9),
  'Wernau (Neckar)':()=>gable(155,106,55,7,white,slate)+clock(155,35,7)+windows(3,130,61,25,slate)+
   windows(4,116,82,26)+repeat(5,113,21,arch)+line('M102 97H208',stone,4),
  // Detail studies from the upper town square and the Kohlberg municipal entrance.
  'Denkendorf':()=>eaves(38,235,65,41,stone,wood,24)+dormers(105,5,45,34)+
   glass(46,71,219,16,16)+glass(46,96,219,24,12)+gable(89,82,60,15,stone,clay)+
   windows(3,68,64,21)+arch(89)+rect(48,85,82,4,cream),
  'Kohlberg':()=>rect(77,23,156,97,white)+rect(73,20,164,5,slate)+windows(2,94,34,122,blue)+
   windows(2,94,62,122,blue)+rect(119,26,72,65,stone)+glass(124,29,62,26,4)+
   rect(117,53,76,13,cream)+repeat(8,124,9,x=>dot(x,52,4,clay))+
   glass(124,78,62,31,3)+rect(117,72,76,7,slate)+repeat(3,0,1,i=>rect(123-i*5,109+i*4,64+i*10,3,stone))
 }
 let hall
 switch(town){
 case 'Großbettlingen':
  hall=path('M55 67H228V120H55Z',cream)+path('M228 67L246 33L260 61V120H228Z','#e7b779')+
   path('M46 69L90 32H247L230 69Z',clay)+cupola(151,35)+line('M48 69H232L246 32L264 63',ink,4)+
   repeat(4,92,33,x=>`<g transform="translate(${x} 49)">`+path('M-10 10V0H10V10',ink)+line('M-12 0H12', '#722f25',4)+windows(1,0,1,0)+'</g>')+
   windows(7,70,75,24,'#983c30')+windows(3,70,100,24,'#983c30')+windows(3,166,100,24,'#983c30')+
   windows(1,244,74,0,clay)+windows(1,244,99,0,clay)+path('M130 120V100Q142 91 154 100V120',ink)+line('M142 99V120',gold,1)+line('M130 92H154',ink,2)
  break
 case 'Neuffen':
  hall=cupola(156,30)+path('M80 120V62L138 10L195 62V120',cream)+path('M195 62H248V120H195','#eac98e')+
   path('M138 10L202 25L254 63H195', '#833f32')+path('M80 94H248V120H80',gold)+
   repeat(5,84,22,x=>line(`M${x} 94V59l22 33M${x} 92l22 -33v35`,'#693b2c',2.4))+
   line('M78 94H249M78 76H249M78 58H249M92 47H182M106 36H170M120 25H155M138 12V58M100 48V58M120 30V58M155 30V58M175 48V58','#573728',3)+
   line('M72 65L138 7L202 65M195 60V120M248 62V120',ink,4)+
   windows(4,95,61,28)+windows(4,95,79,28)+windows(2,209,61,24)+windows(2,209,79,24)+clock(138,45,7)+
   repeat(4,86,28,x=>path(`M${x} 120v-12a10 10 0 0 1 20 0v12`,ink))+windows(2,209,101,24)
  break
 case 'Nürtingen':
  hall=cupola(169,29)+path('M42 59H261V120H42Z','#f0c684')+path('M34 59L77 26H231L269 59Z',clay)+
   repeat(4,81,48,x=>path(`M${x} 51V40l8 -4l8 4v11`,ink)+windows(1,x+8,40,0))+
   path('M134 59V41L152 20L171 41V59',cream)+line('M130 43L152 18L175 43M35 59H268',ink,3)+clock(152,43,9)+
   windows(10,55,64,21,'#537676')+windows(10,55,83,21,'#537676')+line('M42 79H261M42 98H261',cream,3)+
   windows(4,55,103,21)+windows(4,181,103,21)+path('M130 120V104H174V120',ink)+line('M152 104V120',gold,2)
  break
 case 'Esslingen am Neckar':
  hall=path('M102 120V66H113V53H128V40H141V29H148V14H162V29H169V40H182V53H197V66H208V120Z','#ad4144')+
   path('M148 29V11Q155 -3 162 11V29',ink)+dot(155,4,2,gold)+windows(1,155,12,0)+
   line('M98 66H212M109 53H201M124 40H186M137 29H173M102 85H208M102 105H208',cream,2.7)+
   windows(7,113,70,14)+windows(7,113,89,14)+clock(155,46,9)+dot(155,60,4,gold)+
   repeat(3,119,30,x=>path(`M${x} 120v-7a6 6 0 0 1 12 0v7`,ink))+
   repeat(2,127,56,x=>dot(x,59,3,cream))+repeat(2,138,34,x=>dot(x,46,2.6,cream))
  break
 default:
  if(!Object.hasOwn(houses,town))return ''
  hall=houses[town]()
 }
 const tree=(x,y)=>`<g transform="translate(${x} 120)">`+dot(0,-y,11,'#8dc9a7')+line(`M0 0v-${y+2}`,ink,3)+'</g>'
 return dot(239,58,47,'#ffdb8d')+path('M0 98Q55 40 170 95T310 68V136H0','#42897a')+
  path('M0 117Q80 82 164 112T310 92V136H0','#276e63')+
  (town==='Esslingen am Neckar'?repeat(2,57,195,x=>path(`M${x-25} 120V81l25 -32l25 32v39`,cream)+line(`M${x-28} 82l28 -36l28 36M${x-25} 81h50M${x-25} 99h50`,ink,3)+windows(3,x-16,84,16)+windows(3,x-16,103,16)):'')+
  hall+tree(26,22)+tree(281,30)+tree(298,17)+path('M0 128L38 118H272L310 123V136H0',ink)
}
