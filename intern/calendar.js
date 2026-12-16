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
 root.innerHTML=`<header><svg viewBox="0 0 170 110" aria-hidden="true"><circle cx="128" cy="48" r="37" fill="#ffd385"/><rect x="14" y="16" width="115" height="88" rx="12" fill="#b9e5d4"/><path stroke="#104c49" stroke-width="8" d="M14 41H129M40 5V29M103 5V29"/><path fill="none" stroke="#14685f" stroke-width="8" d="M43 69L62 85L97 53"/><circle cx="129" cy="80" r="26" fill="#ffdb90"/><path stroke="#104c49" fill="none" stroke-width="5" d="M129 62V80L143 87"/></svg><small>LANDKREIS ESSLINGEN · GEMEINDERAT</small><h1>Meine nächste Sitzung</h1>Öffentliche Tagesordnungen und Vergleiche</header>
 <label for="sessionCity">Meine Kommune</label><select id="sessionCity">${cities.map(c=>`<option>${esc(c)}</option>`).join('')}</select>
 <div id="sessionList"></div><div id="sessionView"></div>
 <details><summary>Quellen und Grenzen</summary>Je Ort zeigen wir den ersten gefundenen Ratstermin ab heute. Jahreslisten sind vorläufig. Änderungen werden ab dem zweiten erfolgreichen Vergleich derselben Sitzung erkannt. Hinweise zu Finanzen und Produktgruppen beruhen auf Titelbegriffen. Ähnliche Titel aus anderen Kommunen sind Recherchehilfen und belegen keine Beschlüsse. Maßgeblich ist die Einladung der Kommune. Die Ortswahl bleibt, soweit möglich, in diesem Browser.</details>`
 const select=el('sessionCity')
 select.value='Großbettlingen'
 try{const c=localStorage.getItem('rr-town');if(cities.includes(c))select.value=c}catch{}
 function renderSession(){
  const c=select.value,m=meetings[c],view=el('sessionView')
  if(!m?.day||m.day<today){
   view.innerHTML=`<article><h2>${esc(c)}</h2>Kein aktueller Gemeinderatstermin erfasst. ${link(sources[c],'Kommunale Quelle prüfen')}</article>`
   return
  }
  const items=m.items||[],n=items.filter(x=>finance.test(x[1])).length
  view.innerHTML=`<article><small>GEMEINDERAT · ${esc(c)}</small><h2>${fmt(m.day)} · ${esc(m.time||'Uhrzeit offen')}${m.time?' Uhr':''}</h2><p>${esc(m.place)}</p>
  ${m.changed?`<p>Ort oder Zeit geändert am ${fmt(m.changed)}</p>`:''}
  <p>${link(m.url,'Einladung und Unterlagen')} · Stand ${fmt(m.checked)}</p>
  ${m.stale||m.checked<today?'<strong>Aktualität ungeprüft · bitte Original prüfen.</strong>':''}
  <p>${items.length?items.length+' Punkte inkl. Unterpunkten · '+n+' mit Finanzhinweis · '+items.filter(x=>x[2]).length+' mit Unterlagen':m.items?'Noch keine Tagesordnung im Portal.':'Tagesordnung nicht ausgelesen. Bitte in der Quelle prüfen.'}</p></article>`
  for(const [nr,title,file,u,added] of items){
   const a=document.createElement('article')
   a.innerHTML=`<small>TOP ${esc(nr)} ${added?' · Ergänzt oder geändert · erkannt '+fmt(added):''}</small><h3>${esc(title)}</h3>
   ${finance.test(title)?'<span>Finanzhinweis</span>':''} ${/beschluss|vergabe|genehmigung/i.test(title)?'<span>Entscheidung prüfen</span>':''}
   ${link(u,file?'Vorlage und Unterlagen':'Zum Tagesordnungspunkt')}${plan(title,c)}${compare(title,c)}`
   view.append(a)
  }
 }
 for(const c of cities.filter(c=>meetings[c]?.items?.length&&meetings[c].day>=today).sort((a,b)=>meetings[a].day.localeCompare(meetings[b].day)).slice(0,4)){
  const b=document.createElement('button');b.textContent=c+' · '+fmt(meetings[c].day)
  b.onclick=()=>{select.value=c;renderSession()};el('sessionList').append(b)
 }
 select.onchange=()=>{try{localStorage.setItem('rr-town',select.value)}catch{}renderSession()}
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
