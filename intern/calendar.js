// One evidence index across modules. Ambiguous agenda matches are discarded.
function rrEvidence(data,meetings){
 const clean=s=>String(s||'').normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase()
 const key=(c,d,t)=>JSON.stringify([c,d,clean(t)])
 const index=new Map(),rows=new WeakMap(),events=[]
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date())
 for(const [city,v] of Object.entries(meetings)){
  if(city==='_extra')continue
  for(const m of v.sessions||[]){
   if(m.day>today||Date.parse(today)-Date.parse(m.day)>90*86400000)continue
   for(const x of m.items||[]){
    const [nr,title]=x,f=m.facts?.[nr],pdf=m.resolutions?.[nr]
    const vote=f?.vote||'',recommend=!!f?.recommend
    const yes=/^(?:Einstimmig zugestimmt|Zugestimmt|Mehrheitlich angenommen|(?:un)?geändert beschlossen)\b/i.test(vote)
    const no=/^(?:Mehrheitlich )?abgelehnt\b/i.test(vote)
    const documented=/^(?:Einstimmiger|Mehrheitlicher) Beschluss\b/i.test(vote)
    const state=recommend?'Ausschussempfehlung':yes?'Angenommen':no?'Abgelehnt':/kenntnis/i.test(vote)?'Kenntnisnahme':documented?'Beschluss dokumentiert':vote?'Abstimmung dokumentiert':pdf?'Beschluss-PDF verfügbar':''
    const e={city,m:{...m,c:city},x,title,nr,pdf,vote,state,recommend,stage:!recommend&&(yes||no||documented)?3:2}
    const k=key(city,m.day,title)
    if(!index.has(k))index.set(k,[])
    index.get(k).push(e)
    if(state)events.push(e)
   }
  }
 }
 for(const r of data){
  if(r[1]==='Amtsblatt')continue
  const candidates=index.get(key(r[0],r[8],r[3]))
  if(!candidates)continue
  const top=/\bTOP\s+(\d+(?:\.\d+)*)/i.exec(r[2])
  const matches=candidates.filter(e=>{
   if(top&&String(e.nr).replace(/\.$/,'')!==top[1])return false
   const id=u=>/[?&]sitzungId=(\d+)/.exec(u)?.[1]
   if(id(r[5])&&id(e.m.url))return id(r[5])===id(e.m.url)
   return r[5]===e.m.url||r[5]===e.x[3]||!!(e.x[5]&&String(e.x[5])===r[2])
  })
  if(matches.length===1&&matches[0].state)rows.set(r,matches[0])
 }
 rrEvidence.get=r=>rows.get(r)
 rrEvidence.events=events
}
function rrResult(parent,e){
 if(!e)return
 const box=document.createElement('div')
 box.className='rrEvidence'
 const b=document.createElement('b')
 b.textContent=(e.recommend?'Empfehlung · ':'')+(e.vote||e.state)
 box.append(b)
 for(const [u,label] of [[e.pdf,'Beschluss (PDF)'],[e.m.protocol,'Protokoll']]){
  if(!/^https:\/\//.test(u))continue
  const a=document.createElement('a')
  a.href=u;a.textContent=label+' ↗';a.target='_blank';a.rel='noopener noreferrer';box.append(' ',a)
 }
 parent.append(box)
}
function startCalendar(meetings,sources,data,budgets,labels,authors,topics,rules,ft){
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
 function matches(title,c,day){
  if(routine.test(title))return []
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
   if(r[8]>=day||r[0]===c||k&&d.k!==k)continue
   const common=q.filter(w=>d.words.includes(w))
   if(common.length<2||!common.some(w=>w.length>=8))continue
   const score=common.reduce((s,w)=>s+weight(w),0)/(norm*d.norm)
   if(score>=.32&&score>(best.get(r[0])?.score||0))best.set(r[0],{score,r})
  }
  return [...best.values()].sort((a,b)=>b.score-a.score).slice(0,3)
 }
 function compare(title,c,day){
  const hits=matches(title,c,day)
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
 <label for="sessionDate">Zeitraum</label><select id="sessionDate"><option value="future">Ab heute</option><option value="short">Vergangene Sitzungen · 30 Tage</option><option value="past">Vergangene Sitzungen · 90 Tage</option></select>
 <div id="sessionList"></div><div id="sessionView"></div>
 <details class="rrInfoPanel"><summary>Quellen und Grenzen</summary>Öffentliche Kalenderauszüge bis zu 90 Tage zurück und 100 Tage im Voraus. Abstimmungen und Beschlüsse erscheinen nur bei eindeutiger Zuordnung. Portale können Termine auslassen. Ein Termin allein bestätigt keine öffentliche Sitzung. Protokolle nur bei eindeutiger Veröffentlichung. Jahreslisten sind vorläufig. Änderungen werden ab dem zweiten erfolgreichen Vergleich derselben Sitzung erkannt. Hinweise zu Finanzen und Produktgruppen beruhen auf Titelbegriffen. Ähnliche Titel aus anderen Kommunen sind Recherchehilfen und belegen keine Beschlüsse. Maßgeblich ist die Einladung der Kommune. Die Ortswahl bleibt, soweit möglich, in diesem Browser.</details>`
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
  startBorder.calendar?.()
  const c=select.value,view=el('sessionView'),past=period.value!=='future'
  const since=new Date(Date.parse(today)-(period.value==='short'?30:90)*86400000).toISOString().slice(0,10)
  const list=all.filter(m=>m.c===c&&(!body.value||m.body===body.value)&&m.day>=since&&(m.day<today)===past)
  if(past)list.reverse()
  view.innerHTML=''
  if(!list.length)view.innerHTML=`<article><h2>${esc(c)}</h2>Für diese Auswahl ist kein Termin erfasst. ${link(sources[c],'Kommunale Quelle prüfen')}</article>`
  if(!past)rrSubscriptions(view,meetings[c]?.feeds,body.value?[body.value]:[])
  if(past&&!body.value){
   const links=(meetings._extra?.[c]?.rows||[]).filter(r=>r[8]>=since&&r[8]<today&&['Sitzungsbericht','Sitzungsunterlage'].includes(r[1])).sort((a,b)=>b[8].localeCompare(a[8]))
   if(links.length){
    const reports=document.createElement('article')
    reports.innerHTML='<h3>Veröffentlichte Sitzungsberichte und Unterlagen</h3>'+links.map(r=>'<p>'+link(r[5],fmt(r[8])+' · '+r[3])+'</p>').join('')
    view.append(reports)
   }
  }
  for(const m of list){
   const block=document.createElement('details')
   block.className='rrMeeting'
   block.innerHTML=`<summary>${fmt(m.day)} · ${esc(m.time||'Zeit offen')} · ${esc(m.body)}${m.note?' · '+esc(m.note):''}${m.items?.length?' · '+m.items.length+' TOP':''}${m.protocol?' · Protokoll':''}</summary>`
   const content=document.createElement('div')
   block.append(content);view.append(block)
   const fill=()=>{if(block.open&&!content.childElementCount)one(m,c,content)}
   block.ontoggle=fill;block.open=target?m.url===target:m===list[0];fill()
   if(target===m.url)requestAnimationFrame(()=>block.scrollIntoView({block:'start'}))
  }
 }
 // Produce evidence-backed sections independently from the compact view.
 function brief(m,c){
  const formal=/^(?:einwohnerfragestunde|bürgerfragestunde|begrüßung|bekanntgab|bekanntmachung nicht|verschiedenes|anfragen$|genehmigung (der |des )?(niederschrift|protokoll)|bauangelegenheiten$|annahme von spenden|genehmigung zur annahme von spenden|feststellung der beschlussfähigkeit)/i
  const topics=[
   [/gebührenkalkulation.*abwasser|abwassergebühr/i,'die Abwassergebühren'],
   [/wirtschaftsplan.*klinik/i,'die Wirtschaftsplanung des Klinikums'],
   [/wirtschaftsplan.*wasser/i,'der Wirtschaftsplan der Wasserversorgung'],
   [/jahresrechnung|jahresabschluss/i,'der Jahresabschluss'],
   [/haushalt/i,'die Haushaltsplanung'],[/bebauungspl/i,'die Bauleitplanung'],
   [/buswartehäuschen/i,'die Buswartehäuschen'],[/gebühr/i,'die Gebührenregelung'],
   [/sporthalle/i,'die Sporthalle'],[/schule/i,'die Schulen'],[/kiga|kindergarten|kita\b/i,'die Kinderbetreuung'],
   [/feuerwehr/i,'die Feuerwehr'],[/radverkehr|radweg/i,'der Radverkehr']]
  const clauses=[
   [/gebührenkalkulation.*abwasser.*beschlussfassung/i,'die Festsetzung der Abwassergebühren'],
   [/bebauungsplan.*satzungsbeschluss/i,'der Satzungsbeschluss zum Bebauungsplan'],
   [/buswartehäuschen.*vergabe/i,'die Vergabe für Buswartehäuschen'],
   [/ersatzneubau.*kiga.*planungsstand/i,'der Planungsstand für den Ersatzneubau des Kindergartens'],
   [/wirtschaftsplan.*wasser.*einbringung/i,'die Einbringung des Wirtschaftsplans für die Wasserversorgung'],
   [/haushalt.*einbringung.*entwurf/i,'die Einbringung des Haushaltsentwurfs'],
   [/jahresabschluss.*pflegeheim|pflegeheim.*jahresabschluss/i,'der Jahresabschluss der städtischen Pflegeheime'],
   [/klinik.*jahresabschluss/i,'der Jahresabschluss des Klinikums']]
  const list=new Intl.ListFormat('de')
  const rows=m.items.map((x,i)=>({x,i,t:x[1],nr:x[0],ref:x[5],fact:m.facts?.[x[0]],tag:topics.find(([re])=>re.test(x[1]))?.[1],phrase:clauses.find(([re])=>re.test(x[1]))?.[1]})).filter(r=>!formal.test(r.t))
  const jump=(r,t='TOP '+r.nr)=>`<button type="button" class="rrJump" data-index="${r.i}">${esc(t.replace(/\.$/,''))}</button>`
  const sections=[]
  const tags=new Map()
  for(const r of rows)if(r.tag&&!tags.has(r.tag))tags.set(r.tag,r)
  const points=[...tags.values()].slice(0,4)
  const agenda=points.map(r=>(r.phrase||r.tag)+' ('+jump(r)+')')
  const tense=m.day<today?'stand':'steht'
  const sentence=parts=>'Auf der Tagesordnung '+(parts.length===1?tense:m.day<today?'standen':'stehen')+' '+list.format(parts)+'.'
  const headline=r=>{
   const title=r.t.split(/\s+[-–]\s+/)[0].replace(/[„“”"]/g,'')
   return '„'+esc(title.length>120?title.slice(0,120).replace(/\s+\S*$/,'')+'…':title)+'“ ('+jump(r)+')'
  }
  if(agenda.length)sections.push(sentence(agenda))
  else if(rows.length)sections.push(sentence(rows.slice(0,3).map(headline)))
  else sections.push('Aus den veröffentlichten Titeln lässt sich kein weiterer Schwerpunkt ableiten.')
  const main=rows.filter(r=>r.phrase&&!points.includes(r)).slice(0,2)
  if(main.length)sections.push('Außerdem '+(m.day<today?'ging':'geht')+' es um '+list.format(main.map(r=>r.phrase.replace(/^der /,'den ')+' ('+jump(r)+')'))+'.')
  const decisions=rows.filter(r=>points.length&&!r.phrase&&!r.fact&&/beschluss|vergabe|satzung|genehmigung/i.test(r.t)&&!points.includes(r)&&!/^antrag/i.test(r.t)).slice(0,2)
  if(decisions.length)sections.push('Als mögliche Entscheidung'+(decisions.length>1?'en sind':' ist')+' '+list.format(decisions.map(headline))+' erkennbar.')
  const amounts=rows.flatMap(r=>{
   const amount=r.t.match(/(?<![\d.,])\b\d+(?:\.\d{3})*(?:,\d{1,2})?\s*(?:(?:Mio\.|Tsd\.)\s*)?(?:€|Euro\b|EUR\b)/i)
   return r.fact?.budget?[jump(r)+' nennt im Protokoll ein Gesamtbudget von '+esc(r.fact.budget)+' Euro.']:amount?[jump(r)+' nennt im Titel einen Betrag von '+esc(amount[0])+'.']:[]
  })
  if(amounts.length)sections.push(amounts.slice(0,3).join(' '))
  const groupsFound=new Map()
  for(const r of rows){const k=code(r.t);if(k&&labels[k]&&budgets.find(b=>b.name===c)?.values[k])groupsFound.set(k,r)}
  if(groupsFound.size)sections.push('Zum Abgleich mit dem Haushalt 2026 '+(groupsFound.size===1?'passt die Produktgruppe ':'passen die Produktgruppen ')+list.format([...groupsFound].slice(0,3).map(([k,r])=>jump(r,labels[k]+' ('+k+')')))+'. Die Planwerte gelten jeweils für die gesamte Produktgruppe.')
  const motions=[],previous=[],similar=[]
  for(const r of rows){
   const same=data.filter(d=>d[0]===c&&((r.ref&&d[2]===r.ref)||d[3]===r.t))
   const named=same.find(d=>authors.get(d)?.names?.length&&['Titel','Dokumenttyp'].includes(authors.get(d).evidence)&&/antrag/i.test(d[1]+' '+d[3]))
   if(named)motions.push('Antrag ('+esc(list.format(authors.get(named).names))+') · '+jump(r))
   else if(/fraktionsantrag|antrag (der|von|des) .*fraktion/i.test(r.t))motions.push('Ein Fraktionsantrag ist unter '+jump(r)+' aufgeführt.')
   const history=prior(c,m,r.x)
   if(history.length)previous.push({r,history})
   if(r.tag&&similar.length<2){
    const hit=matches(r.t,c,m.day).find(({r:d,score})=>score>=.41&&topics.find(([re])=>re.test(d[3]))?.[1]===r.tag)
    if(hit&&!similar.some(s=>s.includes(esc(hit.r[0]))))similar.push('Zu '+jump(r)+' gibt es einen ähnlichen Eintrag aus '+link(hit.r[5],hit.r[0]+' vom '+fmt(hit.r[8]))+'.')
   }
  }
  if(previous.length){
   const refs=arr=>arr.map(({r})=>jump(r)).join(', ')
   sections.push('Frühere Termine zur selben Vorlage · '+refs(previous))
   const recommended=previous.filter(p=>p.history.some(t=>t.info[3]==='vorberatend'&&t.info[4]))
   if(recommended.length)sections.push('Vorberatung mit Ergebnis · '+refs(recommended))
   const disputed=previous.filter(p=>p.history.some(t=>against(t.info[4])))
   if(disputed.length)sections.push('Gegenstimmen dokumentiert · '+refs(disputed))
  }
  sections.push(...motions.slice(0,2),...similar)
  const outcomes=new Map()
  for(const r of rows)if(r.fact){
   const key=r.fact.recommend?'Empfehlung an den Gemeinderat':'Beratungsergebnis'
   const label=key+' · '+esc(r.fact.vote)
   if(!outcomes.has(label))outcomes.set(label,[])
   outcomes.get(label).push(jump(r))
  }
  if(outcomes.size)sections.push([...outcomes].map(([label,tops])=>label+' ('+list.format(tops)+')').join('<br>'))
  if(m.protocol)sections.push(link(m.protocol,'Öffentliches Protokoll')+' · Für den genauen Wortlaut und weitere Ergebnisse bitte das Original prüfen.')
  else if(m.day<today)sections.push('Kein öffentliches Protokoll verknüpft. Aus der Tagesordnung allein folgt kein Beschluss.')
  return sections
 }
 function compact(m,c,view){
  const box=document.createElement('details')
  box.className='rrBrief'
  box.innerHTML='<summary>Die Sitzung in Kürze</summary>'
  box.ontoggle=()=>{
   if(!box.open||box.childElementCount>1)return
   box.insertAdjacentHTML('beforeend',brief(m,c).map(s=>'<p>'+s+'</p>').join('')+'<small>Regelbasiert aus öffentlichen Titeln und verfügbaren Protokollangaben erstellt. Auswahl und Themenvergleiche können unvollständig sein.</small>')
  }
  box.onclick=e=>{
   const b=e.target.closest('.rrJump')
   if(!b)return
   const target=view.querySelectorAll('article')[Number(b.dataset.index)+1]
   target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'center'})
  }
  view.append(box)
 }
 function meetingStatus(m){
  if(m.fetchFailed || (m.stale && m.day>=today))return 'Aktualisierung fehlgeschlagen · bitte Original prüfen'
  if(m.day<today)return 'Archiviert'
  return m.checked===today?'Aktuell':''
 }
 function prior(c,m,x){
  return (startCases.history?.(c,x)||[]).filter(t=>t.first<m.day&&t.first<today)
 }
 function bodyName(t){
  return (t.city==='Nürtingen'&&({GR:'Gemeinderat',VA:'Verwaltungsausschuss',BA:'Bau-, Planungs- und Umweltausschuss'})[t.bodyCode])||t.bodyCode||t.ref
 }
 function against(v){
  return /\b[1-9]\d*\s*(?:Gegenstimmen?|Nein[- ]?Stimmen?)\b/i.test(v||'')
 }
 function navigation(a,c,m,x){
  function button(label,fn){
   const b=document.createElement('button')
   b.type='button';b.textContent=label;b.onclick=fn;a.append(b)
  }
  const steps=prior(c,m,x)
  if(steps.length){
   const box=document.createElement('details')
   box.className='rrBrief'
   box.innerHTML='<summary>Frühere Termine zur Vorlage · '+steps.length+(steps.some(t=>against(t.info[4]))?' · Gegenstimmen dokumentiert':'')+'</summary>'
   for(const t of steps){
    const p=document.createElement('p'),vote=t.info[4],body=bodyName(t)
    const role=t.info[3]==='vorberatend'?'Vorberatung':t.info[3]==='beschließend'?'Beschlussfassung':t.info[3]
    p.innerHTML=link(t.url,fmt(t.first)+' · '+body+(t.nr&&t.bodyCode?' · TOP '+t.nr:''))+'<br>'+esc([role,vote||'Auf der Tagesordnung · Ergebnis offen'].filter(Boolean).join(' · '))
    if(t.session?.protocol)p.innerHTML+=' · '+link(t.session.protocol,'Protokoll')
    const seats=startCases.councils?.[c]?.a?.[body]
    if(seats&&Object.keys(seats).length){
     const line=document.createElement('small')
     line.textContent='Aktuelle Zuordnung der Sitze · '+Object.entries(seats).map(([k,n])=>k+' '+n).join(' · ')+' (keine Abstimmungsliste)'
     p.append(document.createElement('br'),line)
     const md=document.createElement('button')
     md.type='button';md.textContent='Sitze & Ausschüsse ansehen'
     md.onclick=()=>{
      el('mdTab').click();el('mdPlace').click();el('mdCity').value=c;el('mdNow').click()
      el('mdCity').dispatchEvent(new Event('change',{bubbles:true}))
      const target=[...el('mdContent').querySelectorAll('.pair')].find(row=>row.querySelector('span')?.textContent===body)
      ;(target||el('mdContent')).scrollIntoView({block:'center'})
     }
     p.append(md)
    }
    box.append(p)
   }
   a.append(box)
   button('Vorgang ansehen',()=>startCases.show(c,x,m))
  }
  const k=code(x[1]),i=budgets.findIndex(b=>b.name===c)
  if(k&&Number.isFinite(budgets[i]?.values[k]?.[0])&&el('hhTopic')?.querySelector('option[value="'+k+'"]')){
   button('Zum Haushaltsvergleich · '+k,()=>{
    el('hhTab').click();el('hhCompare').click()
    el('hhMode').value='all';el('hhTopic').value=k;el('hhAll').click()
    const row=[...el('hhResult').querySelectorAll('.rowH')].find(r=>r.querySelector('b')?.textContent===c)
    if(row){row.open=true;row.scrollIntoView({block:'center'})}
   })
  }
 }
 startCalendar.back=(li,t)=>{
  const m=all.find(p=>p.c===t.city&&p.day===t.first&&(p.url===t.url||p.protocol&&p.protocol===t.url||p.items?.some(x=>x[3]===t.url&&x[1]===t.title)))
  if(!m)return
  const b=document.createElement('button')
  b.className='rrSessionLink';b.textContent='Sitzung öffnen →';b.type='button'
  b.onclick=()=>{go(m);requestAnimationFrame(()=>{
   const i=m.items?.findIndex(x=>String(x[0])===t.nr||x[1]===t.title)
   if(i>=0)el('sessionView').querySelectorAll('.rrMeeting[open] article')[i+1]?.scrollIntoView({block:'center'})
  })}
  li.append(b)
 }
 function one(m,c,view){
  const status=meetingStatus(m)
  const items=m.items||[],n=items.filter(x=>finance.test(x[1])).length
  view.innerHTML=`<article><small>${esc(m.body)} · ${esc(c)}</small><h2>${fmt(m.day)} · ${esc(m.time||'Uhrzeit offen')}${m.time?' Uhr':''}</h2><p>${esc(m.place)}</p>
  ${m.changed?`<p>Ort oder Zeit geändert am ${fmt(m.changed)}</p>`:''}
  <p>${link(m.url,m.overview?'Zur Sitzungsübersicht':'Zur Sitzung und den Unterlagen')}${m.protocol?' · '+link(m.protocol,'Öffentliches Protokoll'):''} <span class="rrMeetingStatus" style="font-size:13px!important;font-weight:400!important;line-height:1.45;color:${m.fetchFailed||m.stale&&m.day>=today?'#864600':'#486361'}">· ${status?status+' · ':''}Stand ${fmt(m.checked)}</span></p>
  <p>${items.length?items.length+' Punkte inkl. Unterpunkten · '+n+' mit Finanzhinweis · '+items.filter(x=>x[2]).length+' mit Unterlagen':m.overview?'Im Kalender angekündigt. Noch keine Tagesordnung verlinkt.':m.items?'Keine öffentlichen Punkte erfasst.':'Tagesordnung nicht ausgelesen. Bitte in der Quelle prüfen.'}</p></article>`
  rrCalendarButton(view.firstElementChild,m)
  if(items.length)compact(m,c,view)
  for(const x of items){
   const [nr,title,file,u,added,ref]=x
   const a=document.createElement('article')
   a.innerHTML=`<small>TOP ${esc(nr)} ${esc(ref)} ${added?' · Ergänzt oder geändert · erkannt '+fmt(added):''}</small><h3>${esc(title)}</h3>
   ${finance.test(title)?'<span>Finanzhinweis</span>':''} ${m.facts?.[nr]?'<span>'+esc((m.facts[nr].recommend?'Empfehlung · ':'')+m.facts[nr].vote)+'</span>':/beschluss|vergabe|genehmigung/i.test(title)?'<span>Entscheidung prüfen</span>':''}
   ${link(u,file?'Vorlage und Unterlagen':'Zum Tagesordnungspunkt')}${m.resolutions?.[nr]?' · '+link(m.resolutions[nr],'Beschluss (PDF)'):''}${plan(title,c)}${compare(title,c,m.day)}`
   navigation(a,c,m,x)
   rrProjectLink(a,c,title)
   startBorder.related?.(a,c,title)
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
     const fact=x&&m.facts?.[x[0]],pdf=x&&m.resolutions?.[x[0]]
     if(fact||pdf)rrResult(box,{m,pdf,vote:fact?.vote,recommend:fact?.recommend,state:'Beschluss-PDF verfügbar'})
     if(!x){
      const count=Object.keys(m.facts||{}).length,docs=Object.keys(m.resolutions||{}).length
      if(count||docs)b.textContent+=' · '+count+' Ergebnisse · '+docs+' Beschluss-PDFs'
     }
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
 const budget=panel('hhResult','Beratungen mit Haushaltsbezug',()=>flat.filter(({m,x})=>el('hhTopicLabel').hidden?m.c===el('hhCity')?.selectedOptions[0]?.text&&(finance.test(x[1])||code(x[1])):code(x[1])===val('hhTopic')))
 const search=panel('count','Passende öffentliche Tagesordnungspunkte',()=>{
  const words=val('q').trim().split(/\s+/).filter(Boolean)
  if(val('kind')||val('actor')||val('scope')||val('certainty'))return []
  return flat.filter(({m,x})=>(!val('city')||val('city')===m.c)&&(!+val('year')||m.day.startsWith(val('year')))&&match([m.body,m.c,x[1],x[5]].join(' '),words))
 })
 const questions=panel('askDirect','Sitzungen und Tagesordnungen',()=>{
  const q=normal(val('askQ')).replace(/\bl-e\b/g,'leinfelden-echterdingen')
  if(!q||val('askParty'))return []
  const c=val('askTown')||cities.find(t=>q.includes(normal(t.split(' am ')[0])))||''
  const words=q.replace(normal(c.split(' am ')[0]),'').split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!/^(tagt|termin.*|findet|welche|wann|welche.*|nachst.*|sitzung.*|gremien|wurde.*|behandelt|abgestimmt|abstimmung.*|ergebnis.*|beschluss.*|beschlusse|angenommen|abgelehnt|entschieden|stimmen|dazu|gibt|tagesordnung.*|beraten|schon|kommende.*|steht|thema|beschlossen|uber|einen|letzte.*|findet|statt|haben|dieses|offentlich.*)$/.test(w)).map(w=>w.replace(/(es|en)$/,''))
  const check=m=>!c||m.c===c
  if(!words.length&&!/sitzung|termin|tagesordnung|gremien|abstimm|beschloss|beschluss/.test(q))return []
  const when=m=>/nachst|kommend|wann/.test(q)?m.day>=today:/letzte|wurde/.test(q)?m.day<today:true
  const required=val('askState')||(/abgelehnt/.test(q)?'Abgelehnt':/angenommen/.test(q)?'Angenommen':'')
  if(required||/abgestimmt|abstimm|beschloss|entschieden|beschluss|stimmen/.test(q)){
   return (rrEvidence.events||[]).filter(e=>check(e.m)&&when(e.m)&&(!required||required===e.state)&&match([e.title,e.m.body,e.m.day,e.x[5]].join(' '),words)).sort((a,b)=>b.m.day.localeCompare(a.m.day))
  }
  return all.filter(m=>check(m)&&when(m)).flatMap(m=>match(m.body+' '+(m.note||'')+' '+m.day,words)?[{m}]:(m.items||[]).filter(x=>match(m.body+' '+m.day+' '+x[1],words)).map(x=>({m,x})))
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
 startCalendar.place=c=>{select.value=c;bodies();period.value='future';tab.click()}
 startHome({calendarFeeds:meetings,ft,data,topics,rules,budgets,labels,cities,all,go,select,today,fmt,esc,link})
}

// No personal selections, bookmarks or draft contents leave the browser.
function rrCalendarButton(parent,m){
 if(!m?.ical)return
 const b=document.createElement('button')
 b.type='button';b.className='rrIcs'
 b.title='In Kalender übernehmen'
 b.setAttribute('aria-label',b.title)
 b.innerHTML='<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/></svg>'
 b.onclick=()=>{
  const a=document.createElement('a')
  const url=URL.createObjectURL(new Blob([m.ical],{type:'text/calendar;charset=utf-8'}))
  a.href=url;a.download='RatsRadar-'+m.day+'.ics'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
 }
 const head=document.createElement('div'),labels=document.createElement('div')
 head.className='rrMeetingHead'
 labels.append(...parent.querySelectorAll(':scope > small, :scope > h2'))
 head.append(labels,b);parent.prepend(head)
}
function rrSubscriptions(parent,feeds,chosen=[]){
 if(!feeds?.['']||!/^https?:$/.test(location.protocol))return
 const panel=document.createElement('details')
 panel.className='rrFeed rrInfoPanel'
 function add(node,tag,title){
  const child=document.createElement(tag);child.textContent=title;node.append(child);return child
 }
 add(panel,'summary','Sitzungen abonnieren')
 add(panel,'p','Abos aktualisiert deine Kalender-App regelmäßig. Für eine Auswahl abonniere jedes gewünschte Gremium einzeln. In Google Kalender oder Outlook kannst du den Link als Internetkalender hinzufügen.')
 const names=chosen.length?[...new Set(chosen)]:['']
 for(const name of names){
  if(!feeds[name])continue
  const url=new URL('kalender/'+feeds[name],location.href)
  const row=add(panel,'div','')
  add(row,'strong',name||'Alle Gremien der Kommune')
  const link=add(row,'a','Kalender abonnieren ↗')
  link.href=url.href.replace(/^https?:/,'webcal:')
  const copy=add(row,'button','Link kopieren')
  copy.type='button'
  copy.onclick=async()=>{
   try{await navigator.clipboard.writeText(url.href);copy.textContent='Kopiert'}
   catch{
    const field=row.querySelector('input')||add(row,'input','')
    field.readOnly=true;field.value=url.href;field.setAttribute('aria-label','Abolink')
    field.select()
   }
  }
 }
 if(panel.querySelector('a'))parent.append(panel)
}
