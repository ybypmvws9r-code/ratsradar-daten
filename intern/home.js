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
}
function startHome({ft,data,topics,rules,budgets,labels,cities,all,go,select,today,fmt,esc,link}){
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
 <button id="homeJump">Merkliste</button></div>
 <div id="homeChoices" hidden><p>Wähle die Themen für deine Übersicht. Die Zuordnung folgt dem Themenradar.</p><div></div><button id="homeDone">Fertig</button></div>
 <div id="homeBodies" hidden><p>Wähle Ausschüsse und weitere Gremien aus dem Sitzungskalender. Der Gemeinderat bleibt dabei. Ohne Auswahl werden alle Gremien berücksichtigt.</p><div></div>
 <button id="bodiesDone">Fertig</button> <button id="bodiesClear">Auswahl löschen</button></div>
 <div id="homeGrid"></div>
 <article id="homeSaved" tabindex="-1"></article>
 <details class="homePrivacy"><summary>Persönliche Einstellungen und Datenschutz</summary>
 <p id="homeStorage">Kommune, Themen, Ausschüsse, Merkliste und Vergleichsstand bleiben in diesem Browserprofil. Auf gemeinsam genutzten Geräten können andere mit Zugang zum RatsRadar sie sehen. Es gibt keine Synchronisierung.</p>
 <button id="homeClear">Persönliche Einstellungen löschen</button></details>`
 const picker=el('homeCity')
 for(const city of cities)picker.add(new Option(city,city))
 picker.value=town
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
  if(!state.saved.size){note(box,'Mit dem Lesezeichen speicherst du Fundstellen aus der Suche, dem Vorgangsradar und deiner Übersicht.');return}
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
  button(session,next?'Sitzung öffnen →':'Sitzungsradar öffnen →',()=>{
   if(next)go(next);else startCalendar.place(town)
  })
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
 prefs(false)
 el('homePrefs').onclick=()=>prefs(el('homeChoices').hidden)
 el('homeDone').onclick=()=>{prefs(false);el('homePrefs').focus()}
 el('homeJump').onclick=()=>el('homeSaved').focus()
 el('homeClear').onclick=()=>{
  if(!confirm('Kommune, Themen, Ausschüsse, Merkliste und Vergleichsstände in diesem Browser löschen?'))return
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
  if(root.hidden)return
  for(const id of ['trends','searchPage','fr','extraPage','hh100','md97','ask11','session12','cases16'])el(id).hidden=true
  for(const t of el('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
  setupBodies();render()
 })
}
