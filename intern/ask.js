function startAsk({rows,date},data,authors,snapshot,county,ready,ft,councils,budgets,labels,meetings){
 const towns=Object.keys(councils).sort((a,b)=>a.localeCompare(b,'de'))
 const count=t=>data.filter(r=>r[0]===t).length
 const el=id=>document.getElementById(id)
 const root=document.createElement('section'),tab=document.createElement('button')
 tab.id='askTab';tab.textContent='Frag RatsRadar';tab.setAttribute('aria-pressed','false')
 root.id='ask11';root.hidden=true
 el('tabs').append(tab);el('extraPage').before(root)
 el('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  root.hidden=b!==tab;tab.setAttribute('aria-pressed',String(!root.hidden))
  if(!root.hidden){
   for(const id of ['trends','searchPage','fr','extraPage','hh100','md97'])if(el(id))el(id).hidden=true
   for(const t of el('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
  }
 })
 root.innerHTML=`<header><div class="askHero"><div><small>LANDKREIS ESSLINGEN · RECHERCHE</small>
 <h1>Frag RatsRadar</h1><p>${towns.length} Kommunen · ${data.length.toLocaleString("de-DE")} Einträge · ${snapshot.docs.toLocaleString("de-DE")} PDFs ab 2026</p></div>
 <svg viewBox="0 0 280 128" aria-hidden="true">
 <circle cx="221" cy="58" r="44" fill="#ffd37e"/>
 <path fill="#328477" d="M0 115Q85 31 177 92L280 63V120H0Z"/>
 <path fill="#0a3939" d="M0 120L60 91L164 106L280 85V122H0Z"/>
 <path fill="#91caba" d="M48 117V72L107 45L165 72V117Z"/>
 <path fill="#0b4140" d="M35 74L107 37L178 74ZM93 51V28L107 5L121 28V51ZM41 116H171V122H41Z"/>
 <circle cx="107" cy="32" r="7" fill="#ffe4a0"/><path d="M107 27V32L111 34" stroke="#15443e" stroke-width="2" fill="none"/>
 <path fill="#0b4140" d="M57 81H68V109H57ZM77 81H88V109H77ZM126 81H137V109H126ZM146 81H157V109H146Z"/>
 <path fill="#ffe4a0" d="M97 116V94A10 10 0 0 1 117 94V116Z"/>
 <path fill="#e1f4eb" d="M160 12H221Q236 12 236 27V55Q236 70 221 70H192L170 88V70H160Q145 70 145 55V27Q145 12 160 12Z"/>
 <path d="M180 33C180 18 204 19 202 33C201 41 190 40 190 48M190 58V58.2" fill="none" stroke="#10544e" stroke-width="6" stroke-linecap="round"/>
 <path fill="#0b4140" d="M218 77H257Q268 77 268 88V98Q268 110 257 110V121L242 110H218Q207 110 207 98V88Q207 77 218 77Z"/>
 <g fill="#ffd37e"><circle cx="224" cy="94" r="3.5"/><circle cx="237" cy="94" r="3.5"/><circle cx="250" cy="94" r="3.5"/></g></svg></div>
 <form><label for="askQ">Was möchtest du wissen?</label><div><input id="askQ" type="search" autocomplete="off" placeholder="Was wurde zur Stadtbücherei beantragt?"><button type="submit">Fragen</button></div></form></header>
 <div id="askDirect" aria-live="polite"></div><div id="askExamples"></div>
 <details id="planPick"><summary>Haushaltsvergleich · ${Object.keys(labels).length} Produktgruppen</summary><div class="askFilters"><label>Aufgabenbereich<select id="pickGroup"></select></label><label>Kennzahl<select id="pickMetric"><option>Aufwand</option><option>Aufwand je Einwohner</option><option>Erträge</option><option>Deckungslücke</option><option>Kostendeckung</option><option>Nettoressourcenbedarf</option></select></label><button id="pickGo">Vergleichen</button></div></details><div class="askFilters"><label>Kommune<select id="askTown"><option value="">Alle Kommunen</option></select></label><label>Antragsteller<select id="askParty"><option value="">Alle Gruppen</option></select></label><label>Ergebnis<select id="askState"><option value="">Alle Ergebnisse</option></select></label><button id="askReset">Zurücksetzen</button></div>
 <div id="askFacts" aria-live="polite"></div><p class="askNote">Lokale Suche ohne externe KI. Eine Jahresangabe lädt den verfügbaren PDF-Index für dieses Jahr. Haushaltspläne und Anträge sind keine Belege für tatsächliche Ausgaben. Stand ${date.split("-").reverse().join(".")}. Die Auswertung ist unvollständig. Fehlende Treffer sind kein Nachweis, dass es keine Anträge gab.</p>
 <details><summary>Abdeckung und Quellen</summary><p>Erfasst werden mögliche Anträge aus RIS-Titeln und Haushaltslisten. Mehrfachberatungen können mehrere Fundstellen erzeugen. Ausschussempfehlungen und Verweisungen belegen keine endgültige Annahme. Der Filter „Abgelehnt“ umfasst auch Teilablehnungen.</p><div id="askCoverage"></div></details><p class="askNote">Für ${rows.filter(r=>r.extracted).length} Fundstellen wurden zusätzliche Angaben automatisch aus öffentlichen Dokumenten gelesen. Bitte vor der Verwendung die verlinkten Originale prüfen.</p><div id="askSources"></div><div id="askMotions"><h3>Anträge und Beratungen</h3><div id="askSummary" role="status"></div><div id="askList"></div></div>`
 const town=el('askTown')
 for(const [k,v] of Object.entries(labels).sort((a,b)=>a[1].localeCompare(b[1],'de')))el('pickGroup').add(new Option(v+' · '+k,k))
 el('pickGroup').value='3650'
 el('pickGo').onclick=()=>reset(el('pickMetric').value+' '+labels[el('pickGroup').value]+' (Produktgruppe '+el('pickGroup').value+')',town.value)
 for(const t of towns){
  const n=rows.filter(r=>r.city===t).length
  town.add(new Option(t,t))
  const b=document.createElement('button');b.textContent=t+' · '+count(t)+' Einträge · '+n+' Antragsfundstellen · '+Object.keys(budgets.find(x=>x.name===t)?.values||{}).length+' Planwerte · Wahl 2024'
  b.onclick=()=>{reset('',t);el('askSummary').scrollIntoView()}
  el('askCoverage').append(b)
 }
 const q=el('askQ'),party=el('askParty'),state=el('askState')
 const norm=s=>s.toLowerCase().replaceAll('ß','ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const groups=['Grüne','CDU','SPD','Freie Wähler','FDP/Volt','Die Linke/FÜR','AfD','WIR / Sportplätze erhalten']
 for(const g of [...new Set([...groups,...rows.map(r=>r.party)])].sort())party.add(new Option(g,g))
 for(const s of [...new Set(rows.map(r=>r.state))].sort())state.add(new Option(s,s))
 const stop=new Set(norm('Abstimmung Antrag Antragsteller Anträge Auswirkungen Beschluss Betrag Deckungsvorschlag Ergebnis Esslingen Finanzierung Fraktion Fraktionen Geld Haushalt Haushaltsantrag Haushaltsanträge Haushaltsjahr Haushaltsplan Mittel Nachtragshaushalt Neckar abgelehnt abgestimmt abstimmungsergebnis alle allemal als am angenommen auch auf aus ausgang ausgegangen ausgegeben ausgewiesen ausging beantragt bei beim bereits beschlossen bitte dabei dafür dargestellt darüber das dazu deckung dem den der des die diese diesem dieser dieses dort du ein eine einen einer eines einführen einführung eingebracht eingeplant eingestellt entscheiden entschieden erfolg erfolgreich es finanzielle finanzieren finanziert finden findest für gab gedeckt gekostet geld gemeinde gemeinderat gestellt gibt haben hat hatte haushalt haushaltsposition haushaltsstelle hierzu hoch hätte im in ist jemals kannst kommune kosten kostet liste mir mit nach nennen oder rat sagen schon sind sollte stadt stand steht stellte suche tatsächlich und veranschlagt viel viele vom von vorgeschlagen vorgesehen wann war waren was welche welchen welcher welches wer wie wieviel wird wo wollte wurde wurden würde würden zeig zeige zeigen zu zugestimmt zum zur zurückgewiesen über').split(' '))
 const alias={bibliothek:'bucherei',stadtbibliothek:'bucherei',kindergarten:'kita',kindertagesstatten:'kita',verpackungsabgabe:'verpackungssteuer',leerstand:'wohnungsleerstand'}
 function draw(shown=25){
  startBorder.ask?.()
  if(!q.value.trim()&&!town.value&&!party.value&&!state.value){
   ++askSequence
   for(const id of ['askSummary','askList','askFacts','askSources'])el(id).replaceChildren()
   el('askMotions').hidden=true
   return
  }
  let text=norm(q.value.trim()),num=text.match(/\b(?:ha|hh)\s*\/?\s*0*(\d{1,3})\b/)
  const places=[]
  for(const t of towns){
   const parts=[norm(t.replace(' u.T.',' unter Teck').replace(' a.N.',' am Neckar')),norm(t),norm(t).split(' (')[0].split(' a.')[0].split(' u.')[0].split(' am ')[0]]
   for(const name of parts){
    const j=text.indexOf(name)
    if(j>=0&&!/[a-z]/.test(text[j-1]||'')&&!/[a-z]/.test(text[j+name.length]||'')){
     places.push(t);text=text.replace(name,' ');break
    }
   }
  }
  const patterns=['grunen?','cdu','spd','freie wahler','fdp|volt','linken?','afd','wir . sportplatze erhalten']
  const filter=groups.find((g,i)=>new RegExp('\\b('+patterns[i]+')\\b').test(text))
  if(filter)text=text.replace(/\b(grunen?|cdu|spd|freie wahler|fdp|volt|linken?|afd|wir . sportplatze erhalten)\b/g,' ')
  const motionQuestion=/antrag/.test(text)
  const countQuestion=motionQuestion&&/wie *viele?|anzahl/.test(text)
  if(motionQuestion)text=text.replace(/\b(abgegeben|eingereicht|eingebracht|gestellt|beantragt|anzahl|wieviele|insgesamt|antragen|antrage|fraktionsantrage)\b/g,' ')
  const words=text.replace(/\b(?:ha|hh)\s*\/?\s*\d+(?:\/2026)?/g,'').match(/[a-z0-9]+/g)||[]
  const keys=words.filter(w=>!stop.has(w)&&w!=='2026'&&(w.length>2||w==='ki'||/^\d+$/.test(w))).map(w=>alias[w]||w.replace(/kosten$/,'')).filter(Boolean)
  const askedYears=q.value.match(/\b20\d{2}\b/g)||[]
  const reject=/abgelehnt|zuruckgewiesen/.test(text),accept=/angenommen|erfolgreich/.test(text)
  if(shown===25)showSources({text,raw:q.value,places,place:town.value,keys,party:party.value||filter,state:state.value,data,authors,snapshot,county,ready,ft,councils,budgets,labels,norm,esc,stop})
  const direct=el('askDirect'),summary=el('askSummary')
  const prominent=motionQuestion&&!/sitzverteilung/.test(text)
  if(prominent)direct.append(summary)
  else el('askList').before(summary)
  const list=[]
  for(const r of rows){
   if((town.value&&town.value!==r.city)||(places.length&&!places.includes(r.city)))continue
   if(askedYears.length&&!askedYears.includes("2026"))continue
   if(num&&+num[1]!==+r.k||[filter,party.value].some(g=>g&&!r.party.includes(g))||state.value&&state.value!==r.state)continue
   if(reject!==accept&&!(reject?/abgelehnt/i:/angenommen/i).test(r.state))continue
   const title=norm(r.title),fields=norm([r.pos,r.body,r.money,r.why,r.decision,r.party,r.ref].join(' '))
   const score=keys.map(k=>title.includes(k)?4:fields.includes(k)?1:0)
   if(score.includes(0))continue
   list.push([r,score.reduce((a,b)=>a+b,0)])
  }
  list.sort((a,b)=>b[1]-a[1])
  const counts={}
  for(const [r] of list)counts[r.state]=(counts[r.state]||0)+1
  el('askMotions').hidden=!list.length&&(!party.value&&!state.value||prominent)
  const placesCount=new Set(list.map(([r])=>r.city)).size
  el('askSummary').textContent=list.length?list.length+(list.length===1?' Fundstelle':' Fundstellen')+' in '+placesCount+(placesCount===1?' Kommune':' Kommunen')+' · '+Object.entries(counts).map(([k,v])=>k+' '+v).join(' · '):'Keine passende Fundstelle im Pilotbestand. Versuche ein Stichwort wie „Bücherei“ oder eine Vorlagennummer. Das schließt weitere Anträge nicht aus.'
  if(!list.length&&el('askMotions').hidden)el('askSummary').textContent=''
  if(countQuestion&&list.length){
   const answer=document.createElement('p')
   const group=filter||party.value
   const tally=new Map()
   for(const [r] of list)tally.set(r.party,(tally.get(r.party)||0)+1)
   answer.textContent='2026 · '+list.length+(list.length===1?' erfasste Antragsfundstelle':' erfasste Antragsfundstellen')+' in '+placesCount+(placesCount===1?' Kommune.':' Kommunen.')
   if(group)answer.textContent+=' '+[...tally].sort((a,b)=>b[1]-a[1]).map(([k,v])=>v+' × '+k).join(' · ')
   summary.replaceChildren(answer,document.createTextNode('Gezählt werden Fundstellen im erfassten Bestand. Mehrfachberatungen sind möglich.'))
  }else if(list.length>1&&list.length<=5&&q.value){
   const answer=document.createElement('p')
   answer.textContent=list.map(([r])=>r.city+' · '+r.title+' ('+r.state+')').join(' • ')
   el('askSummary').prepend(answer)
  }
  if(list.length===1&&!countQuestion){
   const r=list[0][0]
   const conclusion={'Abgelehnt':'Der Gemeinderat lehnte den Antrag ab.','Angenommen':'Der Gemeinderat nahm den Antrag an.','Mit Änderungen angenommen':'Der Gemeinderat nahm den Antrag mit Änderungen oder Auflagen an.','Verwaltungsauftrag':'Der Gemeinderat beauftragte die Verwaltung mit der weiteren Bearbeitung.','Verwiesen':'Belegt ist eine Verweisung zur weiteren Beratung.','Kenntnisnahme':'Der Gemeinderat nahm den Bericht zur Kenntnis.','Teilweise abgelehnt':'Der Rat lehnte Teile ab und erteilte einen Berichtsauftrag.'}
   const answer=document.createElement('p')
   answer.textContent=r.city+' · '+(conclusion[r.state]||r.decision||'Ein abschließender Beschluss ist hier nicht belegt.')+' „'+r.title+'“ · '+r.party+'.'+(r.money&&r.money!=="-"?' '+r.money:'')
   const heading=document.createElement('small');heading.textContent='Kurzantwort';el('askSummary').prepend(heading,answer)
  }
  const link=(u,t)=>!/^https:\/\//.test(u)?esc(t):'<a target="_blank" rel="noopener noreferrer" href="'+esc(u).replaceAll(String.fromCharCode(34),'&quot;')+'">'+esc(t)+' ↗</a>'
  const field=(k,v)=>v&&v!=='-'?'<h4>'+k+'</h4><p>'+esc(v)+'</p>':''
  if(typeof shown!=='number')shown=25
  el('askList').innerHTML=list.slice(0,shown).map(([r],i)=>`<article><small>${esc(r.city)} · ${esc(r.ref)} · ${esc(r.party)}</small>
   <h3>${esc(r.title)}</h3><span class="askBadge">${esc(r.state)}</span>${r.date?' · '+esc(r.date):r.year?' · Haushalt '+esc(r.year):''}
   ${r.warning?'<p>'+esc(r.warning)+'</p>':''}
   <details ${i===0&&q.value?'open':''}><summary>Antrag, Haushalt und Entscheidung</summary>
   ${field('Antrag · Auszug',r.body)}${field('Begründung · Auszug',r.why)}
   ${field('Haushaltsstelle laut Antrag',r.pos)}${field('Finanzielle Auswirkungen laut Antrag',r.money&&r.money!=='-'?r.money:'Kein gesonderter Betrag extrahiert. Siehe Originalantrag.')}
   ${field(r.state==='Ausschussempfehlung'?'Empfehlung · kein Ratsbeschluss':'Beratungsstand',r.decision)}${field('Abstimmung über den Beschlusstext',r.vote)}
   ${r.history.length?'<h4>Beratungsverlauf · Protokolle</h4>':''}${r.history.map(([d,g,u])=>link(u,d+' · '+g)).join('<br>')}</details>
   <footer>${link(r.url,r.k&&r.body?'Antrag':'Originalquelle')}${r.final?link(r.final,'Beschlussprotokoll'):''}</footer></article>`).join('')
  if(list.length>shown){
   const more=document.createElement('button')
   more.textContent='Weitere Fundstellen anzeigen';more.onclick=()=>draw(shown+25)
   el('askList').append(more)
  }
 }
 root.querySelector('form').onsubmit=e=>{e.preventDefault();draw()}
 q.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();draw()}
 })
 q.onsearch=()=>{if(!q.value)draw()};town.onchange=party.onchange=state.onchange=draw
 function reset(s,t=""){town.value=t;q.value=s;el('q').value=s;party.value=state.value='';draw()}
 el('askReset').onclick=()=>reset('')
 for(const s of ['Wie hoch sind die Kinderbetreuungskosten in Frickenhausen?','Wer gibt je Einwohner am meisten für Kinderbetreuung aus?','Wie viele Sitze haben die Grünen in Esslingen?','Personalkosten in Frickenhausen','Grundsteuer in Plochingen','Welche Anträge der Grünen wurden abgelehnt?','Gab es einen Antrag zur Verpackungssteuer?']){
  const b=document.createElement('button');b.textContent=s;b.onclick=()=>reset(s);el('askExamples').append(b)
 }
 if(el('frTitle')){
  const btn=document.createElement('button');btn.id='frOutcomes'
  el('frTitle').after(btn)
  const refresh=()=>{
   const c=el('frCity').value,y=el('frYear').value
   const subset=rows.filter(r=>r.city===c)
   btn.hidden=!!(y&&y!=='2026')||!subset.length
   btn.textContent='Beratungsstand 2026 · alle Arten · '+subset.length+' Fundstellen ansehen →'
  }
  btn.onclick=()=>{tab.click();reset('',el('frCity').value);root.scrollIntoView()}
  for(const id of ['frCity','frYear'])el(id).addEventListener('change',refresh)
  el('frTab').addEventListener('click',refresh)
  refresh()
 }
 draw()
 startCases.councils=councils
 startCases(rows,data,authors,meetings)
 queueMicrotask(()=>{
  el('homeTab').click()
  rrNavigation(el('tabs'))
  rrResearch({meetings,county,budgets,labels,ask:value=>{q.value=value;draw()}})
 })
}

// Keep the original module buttons as the common targets for all cross-links.
function rrNavigation(tabs){
 const groups=[
  ['Mein RatsRadar',{homeTab:''}],
  ['Sitzungen',{sessionTab:''}],
  ['Recherche',{searchTab:'Treffer',askTab:'Frag RatsRadar',trendTab:'Trends'}],
  ['Vorgänge',{caseTab:''}],
  ['Haushalt',{hhTab:''}],
  ['Rat & Fraktionen',{mdTab:'Sitze & Ausschüsse',frTab:'Anträge der Fraktionen'}],
  ['Kreis & Region',{extraTab:''}]
 ]
 const nav=document.createElement('div')
 nav.id='rrNavigation'
 nav.setAttribute('role','navigation')
 nav.setAttribute('aria-label','RatsRadar')
 const label=document.createElement('label')
 label.className='rrMenu'
 label.textContent='Module'
 const menu=document.createElement('select')
 label.append(menu)
 const main=document.createElement('div')
 main.className='rrMain'
 nav.append(label,main)
 function button(parent,title,action){
  const b=document.createElement('button')
  b.type='button'
  b.textContent=title
  b.onclick=action
  parent.append(b)
  return b
 }
 const targets=groups.map(([name,views],index)=>{
  const ids=Object.keys(views)
  const open=id=>document.getElementById(id).click()
  menu.add(new Option(name,String(index)))
  const top=button(main,name,()=>open(ids[0]))
  const sub=document.createElement('div')
  sub.className='rrSub'
  sub.setAttribute('role','group')
  sub.setAttribute('aria-label',name)
  if(ids.length>1){
   for(const id of ids)button(sub,views[id],()=>open(id))
   nav.append(sub)
  }
  return {top,sub,ids}
 })
 function sync(){
  const active=tabs.querySelector('[aria-pressed=true]')?.id
  targets.forEach(({top,sub,ids},i)=>{
   const selected=ids.includes(active)
   if(selected)menu.selectedIndex=i
   top.setAttribute('aria-pressed',String(selected))
   sub.hidden=!selected
   Array.from(sub.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(ids[j]===active)))
  })
 }
 menu.onchange=()=>targets[menu.selectedIndex].top.click()
 new MutationObserver(sync).observe(tabs,{subtree:true,attributeFilter:['aria-pressed']})
 sync()
 tabs.after(nav)
 tabs.hidden=true
}
