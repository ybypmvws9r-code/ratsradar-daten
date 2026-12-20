// Neighbour results remain separate from the district's input arrays and counts.
async function startBorder({state,el,fmt,esc,today,rules,data}){
 const norm=s=>String(s).toLowerCase().replaceAll('ß','ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const local=s=>norm(s).replace('a. d. teck','an der teck').replace('a.d.f.','an der fils')
 const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(rrBorderData):Uint8Array.from(atob(rrBorderData),x=>x.charCodeAt(0))
 const {towns,docs,evidence}=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
 const near=name=>towns.filter(t=>Object.keys(t.near).some(n=>local(n)===local(name)))
 const source=(url,title)=>/^https:\/\//.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)} ↗</a>`:''
 const entries=[]
 for(const t of towns){
  t.total=0
  for(const [url,day,body,list,stamp] of t.rows){
   t.total+=list.length
   for(const [nr,title,files] of list)entries.push({t,url,day,body,nr,title,files,key:norm(title+' '+nr+' '+body),stamp})
  }
 }
 entries.sort((a,b)=>b.day.localeCompare(a.day))
 const active=new Map()
 const choice=city=>{
  if(!active.has(city))active.set(city,new Set(state.read('near-'+city,[])))
  return active.get(city)
 }
 function detail(e,terms=[]){
  const pdf=e.files.map(u=>{
   const hits=docs[u]||{}
   const pages=[...new Set(Object.keys(hits).filter(k=>terms.some(q=>norm(k).includes(q))).flatMap(k=>hits[k]))].sort((a,b)=>a-b)
   return source(u,'PDF')+(pages.length?' · '+pages.slice(0,6).map(p=>source(u+'#page='+p,'S. '+p)).join(' '):'')
  })
  return `<div class="nbItem"><small>${esc(e.t.name)} · ${fmt(e.day)} · ${esc(e.body)} · ${esc(e.nr)}</small><b>${esc(e.title)}</b>${source(e.url,'Zur Sitzung')}${pdf.length?' · '+pdf.slice(0,3).join(' · '):''}${pdf.length>3?'<details><summary>Weitere Unterlagen</summary>'+pdf.slice(3).join(' · ')+'</details>':''}</div>`
 }
 function paged(box,rows,terms=[],limit=4){
  let count=0
  const more=document.createElement('button')
  more.type='button';more.textContent='Weitere anzeigen'
  more.onclick=()=>{
   more.remove()
   box.insertAdjacentHTML('beforeend',rows.slice(count,count+limit).map(r=>detail(r,terms)).join(''))
   count+=limit
   if(count<rows.length)box.append(more)
  }
  more.onclick()
 }
 function verified(city,group,words=[],year=''){
  const rows=evidence.filter(([a,b,d,t])=>(!city||local(a)===local(city))&&group.some(g=>g.name===b)&&d.startsWith(year)&&words.every(w=>norm([a,b,t].join(' ')).includes(w)))
  if(!rows.length)return ''
  return '<details class="nbProof"><summary>Belegte Ortsbezüge · '+rows.length+'</summary><small>Ausgewählte Quellen. Mehrere Ortsbezüge können dieselbe Beratung betreffen.</small>'+rows.map(([a,b,d,t,u])=>'<div class="nbItem"><small>'+esc(a)+' · '+esc(b)+' · '+(d.length===10?fmt(d):d)+'</small>'+source(u,t)+'</div>').join('')+'</details>'
 }
 function describe(t){
  return `<div class="nbItem">${source(t.url,t.name)} · ${esc(t.area)}<small>${t.rows.length?t.rows.length+' Termine · '+t.total+' TOP':'Nur Quellenlink'} · ${esc(t.status)} · Abrufversuch ${fmt(t.checked)}</small></div>`
 }
 const directory=document.createElement('details')
 directory.className='neighbor homeDirectory'
 directory.innerHTML='<summary>Nachbarkommunen · Quellen und Datenstand</summary><p>Nur direkte Nachbarn. Lücken sind möglich. Eine leere Suche schließt Beratungen nicht aus. Termine und TOP sind getrennt gezählt. PDF-Seitensuche für Ortsnamen und ausgewählte Sachbegriffe, ohne vollständige Texterkennung.</p><p>'+entries.length.toLocaleString('de-DE')+' TOP · '+Object.keys(docs).length+' geprüfte PDF-Links · '+towns.length+' Orte</p>'+towns.map(t=>describe(t)+'<small>Angrenzend an '+esc(Object.keys(t.near).join(', '))+'</small>').join('')+'<p>Grenzen © GeoBasis-DE / BKG 2026 · VG250, gemeinsame Grenzlinien · '+source('https://www.govdata.de/dl-de/by-2-0','dl-de/by-2-0')+'</p>'
 directory.hidden=el('home20').hidden
 el('rrInfo').querySelector('.homePrivacy').after(directory)
 const toggle=el('nbPrefs'),picker=el('nbChoices')
 function open(show){
  picker.hidden=!show;toggle.setAttribute('aria-expanded',String(show))
  if(show)for(const id of ['homePrefs','homeCommittees'])if(el(id).getAttribute('aria-expanded')==='true')el(id).click()
 }
 toggle.onclick=()=>open(picker.hidden)
 for(const id of ['homePrefs','homeCommittees'])el(id).addEventListener('click',()=>open(false))
 function home(reset=true){
  const city=el('homeCity').value,options=near(city),selected=choice(city)
  if(reset){
   open(false);picker.replaceChildren()
   picker.insertAdjacentHTML('beforeend','<p>Direkte Nachbarn von '+esc(city)+'. Deine Auswahl gilt in diesem Browser für diesen Ort.</p>')
   for(const t of options){
    const l=document.createElement('label'),i=document.createElement('input')
    i.type='checkbox';i.checked=selected.has(t.id)
    i.onchange=()=>{
     if(i.checked)selected.add(t.id);else selected.delete(t.id)
     state.write('near-'+city,[...selected]);home(false)
    }
    l.append(i,t.name+' · '+t.area);picker.append(l)
   }
   const done=document.createElement('button');done.textContent='Fertig';done.onclick=()=>{open(false);toggle.focus()};picker.append(done)
  }
  const picked=options.filter(t=>selected.has(t.id))
  toggle.hidden=!options.length;toggle.textContent='Meine Nachbarn'+(picked.length?' · '+picked.length:'')
  el('nbHome')?.remove()
  if(!picked.length)return
  const box=document.createElement('article')
  box.id='nbHome';box.className='homeWide neighbor'
  box.innerHTML='<h2>Meine Nachbarn</h2>'+picked.map(t=>{
   const next=t.rows.filter(r=>r[1]>=today).at(-1)
   return describe(t)+(next?source(next[0],fmt(next[1])+' · '+next[2]):'Kein kommender Termin erfasst.')
  }).join('')
  box.insertAdjacentHTML('beforeend',verified(city,picked))
  const list=entries.filter(e=>picked.includes(e.t))
  const hits=list.filter(e=>e.key.includes(norm(city))||rules.some(([name,re])=>state.topics.has(name)&&re.test(e.title)))
  if(list.length){
   box.insertAdjacentHTML('beforeend','<h3>'+(hits.length?'Zu meinem Ort oder meinen Themen':'Aktuelle Tagesordnungspunkte')+'</h3>')
   paged(box,hits.length?hits:list,[],3)
  }
  el('homeGrid').children[1].after(box)
 }
 startBorder.home=home;home()
 const wordList=s=>norm(s).match(/[a-z0-9]+/g)||[]
 const skip=new Set(wordList('wie was wann welche gab es wurde wurden wird gibt ist sind der die das ein eine einen einer auch mit in im zu zur zum von für und den dem hat haben schon anträge antrag beschlossen behandelt beraten über wo nach bei'))
 function matches(e,q){
  return q.every(w=>e.key.includes(w)||e.files.some(u=>docs[u]&&Object.keys(docs[u]).some(k=>norm(k).includes(w))))
 }
 function mount(id,before,input,cityId,yearId){
  const box=document.createElement('section')
  box.className='neighbor';box.id='nb'+id
  box.innerHTML='<label><input type="checkbox">Nachbarkommunen einbeziehen</label><div hidden><select aria-label="Nachbarkommune"></select><p></p><div></div></div>'
  el(before).before(box)
  const check=box.querySelector('input'),panel=box.querySelector('div'),select=box.querySelector('select'),note=box.querySelector('p'),out=panel.querySelector('div')
  function render(){
   const city=cityId&&el(cityId).value,year=yearId&&el(yearId).value
   const group=city?near(city):towns
   const query=el(input).value
   const named=group.find(t=>norm(query).includes(norm(t.name)))
   const q=wordList(named?norm(query).replace(norm(named.name),''):query).filter(w=>id!=='Ask'||!skip.has(w))
   if(id==='Ask'&&named)check.checked=true
   panel.hidden=!check.checked
   if(panel.hidden)return
   const prev=select.value
   select.replaceChildren(new Option(city?'Alle direkten Nachbarn':'Alle 28 Nachbarorte',''),...group.map(t=>new Option(t.name,t.id)))
   select.value=group.some(t=>t.id===prev)?prev:''
   if(!group.length){out.replaceChildren();note.textContent='Für diesen Ort ist keine gemeinsame Kreisgrenze erfasst.';return}
   const chosen=group.filter(t=>named?t===named:!select.value||select.value===t.id)
   if(named)select.value=named.id
   select.disabled=!!named
   const years=q.filter(w=>/^20\d\d$/.test(w)),terms=q.filter(w=>!years.includes(w))
   if(!query.trim()&&!city&&!year&&!select.value){
    note.textContent=''
    out.replaceChildren()
    return
   }
   const list=entries.filter(e=>chosen.includes(e.t)&&(!year||e.day.startsWith(year))&&(!years.length||years.includes(e.day.slice(0,4)))&&matches(e,terms))
   note.textContent=list.length+' passende Tagesordnungspunkte · '+chosen.length+' Nachbarorte. Separat gezählt. Es gelten Ort, Suchwörter und Jahr. Kein Nachweis eines Beschlusses.'
   out.replaceChildren()
   if(chosen.length===1)out.innerHTML=describe(chosen[0])
   out.insertAdjacentHTML('beforeend',verified(city,chosen,terms,year||years[0]||''))
   paged(out,list,terms)
  }
  let timer
  function later(){clearTimeout(timer);timer=setTimeout(render,180)}
  check.onchange=select.onchange=render
  for(const key of [input,cityId,yearId].filter(Boolean))el(key).addEventListener('input',later)
  for(const key of ['reset','caseReset','askReset','tabs'])el(key)?.addEventListener('click',later)
  if(id==='Ask')startBorder.ask=later
 }
 mount('Search','radar','q','city','year')
 mount('Cases','caseCount','caseQ','caseCity','caseYear')
 mount('Ask','askDirect','askQ','askTown')
 const sessions=document.createElement('details')
 sessions.className='neighbor';sessions.id='nbSessions'
 el('sessionList').before(sessions)
 function calendar(){
  const city=el('sessionCity').value,opts=near(city),p=el('sessionDate').value
  sessions.hidden=!opts.length
  const since=new Date(Date.parse(today)-(p==='short'?30:90)*86400000).toISOString().slice(0,10)
  sessions.innerHTML='<summary>Sitzungen der direkten Nachbarn · '+opts.length+'</summary><p>Alle Gremien im gewählten Zeitraum. Auswahl auf der Startseite wird hervorgehoben.</p>'+opts.map(t=>{
   const list=t.rows.filter(r=>p==='future'?r[1]>=today:r[1]<today&&r[1]>=since)
   if(p==='future')list.reverse()
   return (choice(city).has(t.id)?'<b>Mein Nachbar</b>':'')+describe(t)+(list.map(([url,d,b,items])=>'<details><summary>'+fmt(d)+' · '+esc(b)+' · '+items.length+' TOP</summary>'+source(url,'Original')+items.map(x=>'<p>'+esc(x[0]+' '+x[1])+'</p>').join('')+'</details>').join('')||'<small>Kein Termin im erfassten Zeitraum.</small>')
  }).join('')
 }
 startBorder.calendar=calendar;calendar()
 const trend=document.createElement('details')
 trend.className='neighbor'
 el('trendList').before(trend)
 trend.innerHTML='<summary>Trendvergleich mit Nachbarorten · 2025 und 2026</summary><p>Anzahl erfasster TOP mit dem Suchwort im Titel. Unterschiede in der Abdeckung können die Zahlen beeinflussen.</p><input type="search" aria-label="Vergleichsbegriff" placeholder="z. B. Feuerwehr"><div></div>'
 const field=trend.querySelector('input')
 field.oninput=()=>{
  const q=norm(field.value.trim())
  trend.querySelector('div').innerHTML=q.length<3?'Bitte mindestens drei Zeichen eingeben.':towns.map(t=>{
   const counts=['2025','2026'].map(y=>{
    const rows=entries.filter(e=>e.t===t&&e.day.startsWith(y))
    return y+' · '+(rows.length?rows.filter(e=>e.key.includes(q)).length+' von '+rows.length:'k. A.')
   })
   return '<div class="nbItem"><b>'+esc(t.name)+'</b>'+(counts.some(c=>c.includes('k. A.'))?'Kein Jahresvergleich · ':'')+counts.join(' / ')+'</div>'
  }).join('')
 }
 trend.ontoggle=()=>{if(trend.open&&!field.value){field.value=el('findTerm').value;field.oninput()}}
 startBorder.related=(parent,city,title)=>{
  const opts=near(city)
  if(!opts.length)return
  const tokens=wordList(title).filter(w=>w.length>=6&&!/^(gemeinde|sitzung|bekannt|beschluss|antrag|offent|anderung|verwaltung|beratung|mitteilung|stellungnahme|bericht|anfrage)/.test(w))
  const hits=entries.filter(e=>opts.includes(e.t)&&tokens.some(w=>e.key.includes(w))&&(e.key.includes(norm(city))||tokens.filter(w=>e.key.includes(w)).length>=2))
  if(!hits.length)return
  const b=document.createElement('details');b.className='neighbor'
  b.innerHTML='<summary>Ähnliche Beratungen bei Nachbarn · '+hits.length+'</summary><small>Wortübereinstimmung. Eine gemeinsame Beratung ist nicht belegt.</small>'
  b.ontoggle=()=>{if(b.open&&!b.querySelector('.nbItem'))paged(b,hits)}
  parent.append(b)
 }
}
