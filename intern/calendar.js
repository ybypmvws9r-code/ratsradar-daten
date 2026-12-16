function startCalendar(meetings,sources,data,budgets,labels){
 const el=id=>document.getElementById(id)
 const root=document.createElement('section'),tab=document.createElement('button')
 root.id='session12';root.hidden=true;tab.id='sessionTab';tab.textContent='Sitzungsradar'
 tab.setAttribute('aria-pressed','false')
 el('tabs').append(tab);el('extraPage').before(root)
 const cities=Object.keys(sources).sort((a,b)=>a.localeCompare(b,'de'))
 const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const link=(u,t)=>/^https:\/\//.test(u)?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)} ↗</a>`:esc(t)
 const fmt=d=>d.split('-').reverse().join('.')
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date())
 const groups=[
 ['5380',/abwasser|schmutzwasser|kläranlage|niederschlagswasser/i],
 ['5330',/wasserversorgung|trinkwasser|wassergebühr/i],
 ['3650',/\bkiga\b|\bkita|kindergart|kindertages|kinderbetreuung/i],
 ['1260',/feuerwehr|brandschutz/i],['2110',/grundschule|gemeinschaftsschule|realschule|gymnasium/i],
 ['5410',/gemeindestraße|straßensanierung|straßenbau/i],['2720',/bücherei|bibliothek/i],
 ['5110',/bebauungsplan|bebauungspläne/i],['4241',/sporthalle|sportplatz/i]]
 const code=t=>groups.find(([k,re])=>re.test(t))?.[0]
 const routine=/bürgerfragestunde|bekanntgabe|verschiedenes|spenden|bauangelegenheiten|anfragen|protokoll/i
 const finance=/haushalt|wirtschaftsplan|gebühr|kosten|finanz|vergabe|zuschuss|kredit|jahresrechnung|investition|auftragswert|entgelt/i
 const tokens=t=>[...new Set((t.toLowerCase().match(/[a-zäöüß]{4,}/g)||[]).filter(w=>!['eine','einer','über','durch','unter','zwischen','gemeinde','stadt','beschluss','beschlussfassung','vorstellung','aktueller','planungsstand','änderung','jahre','neuen','sitzung','beratung','antrag','sowie'].includes(w)))]
 let docs,weight
 function compare(title,c){
  if(routine.test(title))return ''
  const q=tokens(title),k=code(title)
  if(!docs){
   const counts=new Map()
   docs=data.filter(r=>r[8]&&r[8]<today&&r[3]&&r[5]&&!routine.test(r[3])).map(r=>{
    const words=tokens(r[3]);for(const w of words)counts.set(w,1+(counts.get(w)||0))
    return {r,words,k:code(r[3])}
   })
   weight=w=>Math.log((1+docs.length)/(1+(counts.get(w)||0)))**2
   for(const d of docs)d.norm=Math.sqrt(d.words.reduce((s,w)=>s+weight(w),0))
  }
  const norm=Math.sqrt(q.reduce((s,w)=>s+weight(w),0)),best=new Map()
  for(const d of docs){
   const r=d.r
   if(r[0]===c||k&&d.k!==k)continue
   const common=q.filter(w=>d.words.includes(w))
   if(common.length<2||!common.some(w=>w.length>=8))continue
   const score=common.reduce((s,w)=>s+weight(w),0)/(norm*d.norm)
   if(score>=.32&&score>(best.get(r[0])?.score||0))best.set(r[0],{score,r})
  }
  const hits=[...best.values()].sort((a,b)=>b.score-a.score).slice(0,3)
  return hits.length?'<h4>Ähnliche Beratungen</h4>'+hits.map(({r})=>`<p>${link(r[5],r[0]+' · '+fmt(r[8])+' · '+r[3])}</p>`).join(''):''
 }
 function plan(t,c){
  const k=code(t),b=budgets.find(x=>x.name===c),v=b?.values[k]
  if(!k||!labels[k])return ''
  return `<p class="sPlan">Möglicher Haushaltsbezug · ${esc(labels[k])} (${k})<br>${Number.isFinite(v?.[0])?link(b.url.split('#')[0]+'#page='+v[2],'Plan 2026 · '+v[0].toLocaleString('de-DE')+' € ordentlicher Aufwand der gesamten Produktgruppe'):'Kein vergleichbarer Planwert für 2026 verfügbar.'}</p>`
 }
 root.innerHTML=`<header><svg viewBox="0 0 170 110" aria-hidden="true"><circle cx="128" cy="48" r="37" fill="#ffd385"/><rect x="14" y="16" width="115" height="88" rx="12" fill="#b9e5d4"/><path stroke="#104c49" stroke-width="8" d="M14 41H129M40 5V29M103 5V29"/><path fill="none" stroke="#14685f" stroke-width="8" d="M43 69L62 85L97 53"/><circle cx="129" cy="80" r="26" fill="#ffdb90"/><path stroke="#104c49" fill="none" stroke-width="5" d="M129 62V80L143 87"/></svg><small>LANDKREIS ESSLINGEN · GREMIEN</small><h1>Meine Sitzungen</h1>Öffentliche Tagesordnungen und Vergleiche</header>
 <label for="sessionCity">Meine Kommune</label><select id="sessionCity">${cities.map(c=>`<option>${esc(c)}</option>`).join('')}</select>
 <label for="sessionBody">Gremium</label><select id="sessionBody"></select>
 <label for="sessionDate">Zeitraum</label><select id="sessionDate"><option value="future">Ab heute</option><option value="past">Vergangene Sitzungen · bis zu 30 Tage</option></select>
 <div id="sessionList"></div><div id="sessionView"></div>
 <details><summary>Quellen und Grenzen</summary>Öffentliche Kalenderauszüge bis zu 100 Tage im Voraus. Portale können Termine auslassen. Ein Termin allein bestätigt keine öffentliche Sitzung. Protokolle nur bei eindeutiger Veröffentlichung. Jahreslisten sind vorläufig. Änderungen werden ab dem zweiten erfolgreichen Vergleich derselben Sitzung erkannt. Hinweise zu Finanzen und Produktgruppen beruhen auf Titelbegriffen. Ähnliche Titel aus anderen Kommunen sind Recherchehilfen und belegen keine Beschlüsse. Maßgeblich ist die Einladung der Kommune. Die Ortswahl bleibt, soweit möglich, in diesem Browser.</details>`
 const select=el('sessionCity'),body=el('sessionBody'),period=el('sessionDate')
 const all=cities.flatMap(c=>(meetings[c]?.sessions||[]).map(m=>({...m,c}))).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))
 function bodies(name=''){
  body.replaceChildren(new Option('Alle Gremien',''))
  for(const n of [...new Set(all.filter(m=>m.c===select.value).map(m=>m.body))].sort())body.add(new Option(n,n))
  body.value=name
 }

 select.value='Großbettlingen'
 try{const c=localStorage.getItem('rr-town');if(cities.includes(c))select.value=c}catch{}
 bodies()
 function renderSession(target){
  const c=select.value,view=el('sessionView'),past=period.value==='past'
  const list=all.filter(m=>m.c===c&&(!body.value||m.body===body.value)&&(m.day<today)===past)
  if(past)list.reverse()
  view.innerHTML=''
  if(!list.length)view.innerHTML=`<article><h2>${esc(c)}</h2>Für diese Auswahl ist kein Termin erfasst. ${link(sources[c],'Kommunale Quelle prüfen')}</article>`
  for(const m of list){
   const block=document.createElement('details')
   block.className='rrMeeting'
   block.innerHTML=`<summary>${fmt(m.day)} · ${esc(m.time||'Zeit offen')} · ${esc(m.body)}${m.items?.length?' · '+m.items.length+' TOP':''}${m.protocol?' · Protokoll':''}${m.stale?' · ungeprüft':''}</summary>`
   const content=document.createElement('div')
   block.append(content);view.append(block)
   const fill=()=>{if(block.open&&!content.childElementCount)one(m,c,content)}
   block.ontoggle=fill;block.open=target?m.url===target:m===list[0];fill()
   if(target===m.url)requestAnimationFrame(()=>block.scrollIntoView({block:'start'}))
  }
 }
 function one(m,c,view){
  const items=m.items||[],n=items.filter(x=>finance.test(x[1])).length
  view.innerHTML=`<article><small>${esc(m.body)} · ${esc(c)}</small><h2>${fmt(m.day)} · ${esc(m.time||'Uhrzeit offen')}${m.time?' Uhr':''}</h2><p>${esc(m.place)}</p>
  ${m.changed?`<p>Ort oder Zeit geändert am ${fmt(m.changed)}</p>`:''}
  <p>${link(m.url,'Zur Sitzung und den Unterlagen')}${m.protocol?' · '+link(m.protocol,'Öffentliches Protokoll'):''} · Stand ${fmt(m.checked)}</p>
  ${m.stale||m.checked<today?'<strong>Aktualität ungeprüft · bitte Original prüfen.</strong>':''}
  <p>${items.length?items.length+' Punkte inkl. Unterpunkten · '+n+' mit Finanzhinweis · '+items.filter(x=>x[2]).length+' mit Unterlagen':m.items?'Keine öffentlichen Punkte erfasst.':'Tagesordnung nicht ausgelesen. Bitte in der Quelle prüfen.'}</p></article>`
  for(const [nr,title,file,u,added,ref] of items){
   const a=document.createElement('article')
   a.innerHTML=`<small>TOP ${esc(nr)} ${esc(ref)} ${added?' · Ergänzt oder geändert · erkannt '+fmt(added):''}</small><h3>${esc(title)}</h3>
   ${finance.test(title)?'<span>Finanzhinweis</span>':''} ${/beschluss|vergabe|genehmigung/i.test(title)?'<span>Entscheidung prüfen</span>':''}
   ${link(u,file?'Vorlage und Unterlagen':'Zum Tagesordnungspunkt')}${plan(title,c)}${compare(title,c)}`
   view.append(a)
  }
 }
 function go(m){
  select.value=m.c;bodies(m.body);period.value=m.day<today?'past':'future'
  tab.click();renderSession(m.url)
 }
 for(const m of all.filter(m=>m.items?.length&&m.day>=today).slice(0,4)){
  const b=document.createElement('button');b.textContent=m.c+' · '+fmt(m.day)+' · '+m.body
  b.onclick=()=>go(m);el('sessionList').append(b)
 }
 body.onchange=period.onchange=()=>renderSession()
 select.onchange=()=>{try{localStorage.setItem('rr-town',select.value)}catch{}bodies();renderSession()}
 // Separate evidence from meeting titles, never count a discussion as a new motion.
 queueMicrotask(()=>{
 const flat=all.flatMap(m=>(m.items||[]).map(x=>({m,x})))
 const normal=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss')
 function panel(anchor,title,filter,after=false){
  const box=document.createElement('details')
  box.className='rrRelated'
  if(after)el(anchor).after(box);else el(anchor).before(box)
  function refresh(){
   const hits=filter()
   box.hidden=!hits.length
   box.innerHTML=`<summary>${title} · ${hits.length}</summary><p>Öffentliche Beratungen aus dem aktuellen Kalenderauszug. Separat gezählt, da dieselbe Vorlage mehrfach beraten werden kann.</p>`
   if(anchor==='askDirect')box.open=!!hits.length
   let n=0
   function more(){
    for(const {m,x} of hits.slice(n,n+12)){
     const b=document.createElement('button')
     b.textContent=m.c+' · '+fmt(m.day)+' · '+m.body+(x?' · TOP '+x[0]+' '+x[1]:'')+(m.protocol?' · Protokoll':'')
     b.onclick=()=>{go(m);if(x)requestAnimationFrame(()=>el('sessionView').querySelectorAll('details[open] article')[1+m.items.indexOf(x)]?.scrollIntoView({block:'center'}))};box.append(b)
    }
    n+=12
    if(hits.length>n){
     const a=document.createElement('button');a.textContent='Weitere anzeigen'
     a.onclick=()=>{a.remove();more()};box.append(a)
    }
   }
   more()
  }
  refresh();return refresh
 }
 const val=id=>el(id)?.value||''
 const match=(v,words)=>words.every(w=>normal(v).includes(normal(w)))
 const council=panel('mdContent','Sitzungen dieser Kommune',()=>all.filter(m=>m.c===val('mdCity')).map(m=>({m})))
 const motions=panel('frNote','Antragshinweise in Tagesordnungen',()=>flat.filter(({m,x})=>(!val('frCity')||m.c===val('frCity'))&&(!+val('frYear')||m.day.startsWith(val('frYear')))&&/\bantrag\b|fraktionsantrag|haushaltsantrag/i.test(x[1])),true)
 const budget=panel('hhResult','Beratungen mit Haushaltsbezug',()=>flat.filter(({m,x})=>el('hhTopicLabel').hidden?m.c===budgets[+val('hhCity')]?.name&&(finance.test(x[1])||code(x[1])):code(x[1])===val('hhTopic')))
 const search=panel('count','Passende öffentliche Tagesordnungspunkte',()=>{
  const words=val('q').trim().split(/\s+/).filter(Boolean)
  if(val('kind')||val('actor')||val('scope')||val('certainty'))return []
  return flat.filter(({m,x})=>(!val('city')||val('city')===m.c)&&(!+val('year')||m.day.startsWith(val('year')))&&match([m.body,m.c,x[1],x[5]].join(' '),words))
 })
 const questions=panel('askDirect','Sitzungen und Tagesordnungen',()=>{
  const q=normal(val('askQ'))
  if(!q||val('askParty')||val('askState'))return []
  const c=val('askTown')||cities.find(t=>q.includes(normal(t.split(' am ')[0])))||''
  const words=q.replace(normal(c.split(' am ')[0]),'').split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!/^(tagt|termin.*|findet|welche|wann|welche.*|nachst.*|sitzung.*|gremien|wurde.*|behandelt|gibt|tagesordnung.*|beraten|schon|kommende.*|steht|thema|beschlossen|uber|einen|letzte.*|findet|statt|haben|dieses|offentlich.*)$/.test(w)).map(w=>w.replace(/(es|en)$/,''))
  const check=m=>!c||m.c===c
  if(!words.length&&!/sitzung|termin|tagesordnung|gremien/.test(q))return []
  const when=m=>/nachst|kommend|wann/.test(q)?m.day>=today:/letzte|wurde/.test(q)?m.day<today:true
  return all.filter(m=>check(m)&&when(m)).flatMap(m=>match(m.body+' '+m.day,words)?[{m}]:(m.items||[]).filter(x=>match(m.body+' '+m.day+' '+x[1],words)).map(x=>({m,x})))
 },true)
 const trends=panel('trendList','Aktuelle Ausschussthemen',()=>flat.filter(({m,x})=>/ausschuss/i.test(m.body)&&!routine.test(x[1])&&match(x[1],[val('findTerm')||''])))
 const regional=panel('kRoot','Kommunale Beratungen zum Suchbegriff',()=>{
  const q=val('extraQ').trim()
  return q?flat.filter(({x})=>match(x[1],q.split(/\s+/))):[]
 })
 const changes=()=>{regional();council();motions();budget();search();questions();trends()}
 document.addEventListener('change',e=>{if(e.target.matches('select,input[type=checkbox],input[type=radio]'))queueMicrotask(changes)})
 document.addEventListener('click',e=>{if(e.target.closest('#tabs,#hh100 button,#md97 button,#ask11 button,#reset,#searchPage button')&&!e.target.closest('.rrRelated'))queueMicrotask(changes)})
 document.addEventListener('input',e=>{if(e.target===el('extraQ'))regional();if(e.target===el('q'))search();if(e.target===el('askQ'))questions();if(e.target.closest('#trends'))trends()})
 })
 el('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  root.hidden=b!==tab;tab.setAttribute('aria-pressed',String(!root.hidden))
  if(!root.hidden){
   for(const id of ['trends','searchPage','fr','extraPage','hh100','md97','ask11'])if(el(id))el(id).hidden=true
   for(const t of el('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
   renderSession()
  }
 })
}
