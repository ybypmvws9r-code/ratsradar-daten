// Append only, preserving positional links into the original snapshot.
function rrCombine(data,index,calendar){
 const extra=calendar._extra||{}, norm=x=>String(x||'').toLowerCase().replace(/[^a-zäöüß0-9]/g,'')
 const seen=new Set(),agenda=new Set(),added=[]
 function remember(r,append){
  const [town,type,ref,title,y,u,,,d]=r
  if(!town||!title||!Number.isInteger(y)||!/^https:\/\//.test(u))return
  const prefix=town+'|'+y+'|',keys=[prefix+u+'|'+d+'|'+norm(title)]
  if(d&&norm(title).length>=12)keys.push(prefix+d+'|'+norm(title))
  if(/\d{4}\/\d+|\d+\/\d{4}/.test(ref)&&!/^TOP/.test(ref))keys.push(prefix+'ref:'+norm(ref))
  if(type==='Sitzungsbericht'||type==='Sitzungsunterlage'||type==='Amtsblatt')keys.push(prefix+d+'|'+u)
  const known=keys.some(k=>seen.has(k))
  keys.forEach(k=>seen.add(k))
  if(append&&!known){data.push(r);added.push(r)}
 }
 data.forEach(r=>remember(r,false))
 for(const [name,v] of Object.entries(extra)){
  if(name==='Region Stuttgart')continue
  const meta=index.files?.find(f=>f.city===name)
  if(meta){meta.checked=v.checked;meta.error=v.error}
  for(const r of v.rows||[])remember(r,true)
  if(!name.startsWith('Blatt ')&&name!=='Leinfelden-Echterdingen'&&v.sessions?.length)
   calendar[name]={sessions:v.sessions.map(s=>v.error?{...s,stale:true}:s)}
 }
 for(const [c,v] of Object.entries(calendar)){
  if(c==='_extra')continue
  for(const m of v.sessions||[])for(const [nr,title,docs,link,,ref] of m.items||[]){
   const year=Number(m.day.slice(0,4))
   const key=c+'|'+year+'|'+(ref&&/\d/.test(ref)?norm(ref):m.url+'|'+nr+'|'+norm(title))
   if(agenda.has(key))continue
   agenda.add(key)
   remember([c,'Tagesordnungspunkt',ref||('TOP '+nr+' · '+m.body),title,year,link||m.url,'','',m.day],true)
  }
 }
 index.years=[...new Set([...index.years,...added.map(r=>r[4])])].sort()
 return added
}
function rrCoverage(data,index,calendar,ft,plans,councils,authors){
 const create=(p,t,v)=>{const a=document.createElement(t);a.textContent=v||'';p.append(a);return a}
 const box=document.createElement('details')
 box.id='rrCoverage'
 const tabs=document.getElementById('tabs')
 const notice=tabs.nextElementSibling
 const info=document.createElement('footer')
 info.id='rrInfo'
 info.append(box)
 if(notice?.matches('details')&&notice.querySelector('summary')?.textContent.includes('Datenschutz')){
  notice.style.removeProperty('margin-bottom')
  info.append(notice)
 }
 tabs.parentElement.append(info)
 const towns=[...new Set([...Object.keys(councils),...data.map(r=>r[0])])].sort((a,b)=>a.localeCompare(b,'de'))
 create(box,'summary','Datenstand und Abdeckung nach Kommune')
 const label=create(box,'label','Kommune')
 const sel=create(label,'select');sel.style.width='100%'
 const audit=create(info,'details')
 audit.id='rrQualityPanel'
 info.prepend(audit)
 const {errors,gaps,notices={}}=rrQuality
 const failed=new Set([...Object.keys(errors),...Object.keys(notices)]).size
 create(audit,'summary','Datenqualität und Quellenprüfung · '+(failed?failed+' Kommunen mit Abrufhinweisen':'Keine offenen Abrufhinweise'))
 const q=rrQuality.release
 if(q){
  create(audit,'p','Datenprüfung bestanden · '+q.entries.toLocaleString('de-DE')+' Einträge · '+q.pdfs.toLocaleString('de-DE')+' PDFs im Index 2026. Die Prüfung kontrolliert Verweise, Summen und Vergleichsgruppen. Sie bestätigt keine einzelnen Beschlüsse.')
  create(audit,'p','Recherche · Trends · '+q.places+' gemeinsame Kommunen über '+q.years.join(', ')+'. Ab vier Treffern weisen wir auf Orte mit mindestens 60 % der Treffer hin. Unterschiedliche Erfassung und laufende Jahre können Trends verzerren.')
  create(audit,'p','Amtliche Schulden 2022–2025 · 44 Kommunen und Landkreis. Belegte Kreditansätze 2026 · '+q.credits[0]+'/44 und 2027 · '+q.credits[1]+'/44. Kreditansätze sind keine Schuldenstände.')
  const panel=create(audit,'details')
  audit.addEventListener('toggle',()=>{
   if(!audit.open||panel.childNodes.length||!startBudget.qa22)return
   const {checks,decisions,decisionCard}=startBudget.qa22
   if(decisions.length){
    const plans=create(audit,'details')
    create(plans,'summary','Abweichende Planfassungen · '+decisions.length+' abgeglichen')
    for(const c of decisions.slice().sort((a,b)=>a.city.localeCompare(b.city,'de')||a.year-b.year))plans.append(decisionCard(c))
   }
   const open=checks.filter(c=>!c.sources.every(Boolean)).length
   create(panel,'summary','Haushalt · '+(checks.length-open)+' von '+checks.length+' Jahreswechseln abgeglichen · '+open+' offen')
   create(panel,'p','Geprüft wurden die Planansätze in den damals abgerufenen PDF-Fassungen. Die Prüfung belegt weder die Ursache noch den Vollzug. Die verlinkten Dateien können sich ändern.')
   create(panel,'p','Mindestens 100.000 € und mindestens 50 % Unterschied zum Vorjahr oder ausgehend von null. Auch geänderte Zuordnungen können solche Sprünge erklären.')
   const list=create(panel,'ul')
   for(const {sources,label,year} of checks.sort((a,b)=>Number(a.sources.every(Boolean))-Number(b.sources.every(Boolean))||a.label.localeCompare(b.label,'de'))){
    const row=create(list,'li',label+' · '+(sources.every(Boolean)?'Abgeglichen':'Prüfung offen'))
    sources.forEach((source,j)=>{
     if(!source)return
     const [url,page,sha,note]=source
     if(!url.startsWith('https://'))return
     const link=create(row,'a',(year+j)+' · PDF S. '+page+' ↗')
     link.href=url.split('#')[0]+'#page='+page
     link.target='_blank'
     link.rel='noopener noreferrer'
     link.title='Geprüfte Fassung · SHA-256 '+sha
    })
    for(const text of new Set(sources.map(s=>s?.[3]).filter(Boolean)))create(row,'small',text)
   }
  })
 }
 create(audit,'p','Bei einem Abrufproblem können ältere Angaben sichtbar bleiben. Ein fehlender PDF-Treffer kann auch an einer fehlenden Verknüpfung oder einem nicht lesbaren Dokument liegen.')
 function listIssues(title,entries){
  const names=Object.keys(entries).sort((a,b)=>a.localeCompare(b,'de'))
  if(!names.length)return
  create(audit,'strong',title)
  const list=create(audit,'ul')
  for(const name of names){
   const line=create(list,'li')
   const reason=entries[name]
   if(towns.includes(name)){
    const jump=create(line,'button',name)
    jump.type='button'
    jump.onclick=()=>{
     sel.value=name
     sel.onchange()
     box.open=true
     sel.focus()
     box.scrollIntoView({block:'center'})
    }
   }else create(line,'b',name)
   create(line,'span',' · '+(Array.isArray(reason)?reason.join(', '):reason))
  }
 }
 const archives={}
 for(const [name,source] of Object.entries(calendar._extra||{})){
  if(source.archiveThrough)archives[name]='Sitzungsberichte auf der Gemeindewebsite bis '+source.archiveThrough+' verlinkt'
 }
 listIssues('Unbestätigte Abrufe',errors)
 listIssues('Ersatzquellen und Archivstände',notices)
 listIssues('Veröffentlichungsstand',archives)
 listIssues('Lücken im PDF-Index ab 2026',gaps)
 if(ft.rows)create(audit,'small',ft.covered+' von '+ft.rows+' Katalogeinträgen mit lesbarer PDF. Ein Eintrag kann mehrere Dokumente enthalten. Die Dokumentzahlen gelten jeweils für die ganze Kommune.')
 for(const c of towns)sel.add(new Option(c,c))
 const area=create(box,'div'),loadedYears=new Set()
 let covered
 document.addEventListener('rr-current-loaded',e=>{covered=e.detail;sel.onchange()})
 document.addEventListener('rr-archive-loaded',e=>{
  loadedYears.add(e.detail.year)
  sel.onchange()
 })
 const fmt=d=>d?d.split('-').reverse().join('.'):'offen'
 sel.onchange=()=>{
  area.replaceChildren()
  const c=sel.value,rs=data.filter(r=>r[0]===c),m=index.files.find(f=>f.city===c)||calendar._extra?.[c]||{}
  const source=calendar._extra?.[c]||m, paper=calendar._extra?.['Blatt '+c],ss=calendar[c]?.sessions||[]
  if(archives[c])create(area,'p',archives[c])
  if(notices[c])create(area,'p',notices[c].join(' · '))
  if(errors[c])create(area,'p',errors[c].join(' · '))
  if(gaps[c])create(area,'p','PDF-Katalog ab 2026 · '+gaps[c])
  const last=rs.map(r=>r[8]).filter(Boolean).sort().at(-1)
  create(area,'p',rs.length+' Sucheinträge · Letztes erfasstes Datum '+fmt(last))
  if(index.files.some(f=>f.city===c))create(area,'p','Ratsdaten · Letzte Bestätigung '+fmt(source.checked)+(source.error?' · Abruf am '+fmt(source.error)+' unbestätigt, älterer Bestand':''))
  const committees=ss.filter(s=>/aussch(u|ü)ss/i.test(s.body))
  create(area,'p',ss.length+' Termine · davon '+committees.length+' Ausschusssitzungen · '+ss.filter(s=>s.items?.length).length+' mit Tagesordnung'+(ss.some(s=>s.stale)?' · teilweise veraltet':''))
  create(area,'p',(ft.cities?.[c]?.docs||0)+' Rats-PDFs im Index ab 2026 · '+rs.filter(r=>r[1]==='Amtsblatt').length+' Amtsblatteinträge'+(paper?' · Ausgabenlinks geprüft '+fmt(paper.checked)+(paper.error?' · Abruf offen':''):''))
  const history=create(area,'details')
  create(history,'summary','Jahresvergleich der RIS-Einträge')
  const table=create(history,'table')
  table.style.cssText='width:100%;font-size:14px;text-align:left'
  const head=create(table,'tr')
  for(const name of ['Jahr','Vorgänge','Mit Volltext'])create(head,'th',name)
  for(const y of [...index.years].reverse()){
   const n=rs.filter(r=>r[4]===y&&r[1]!=='Nur Tagesordnungstitel'&&r[1]!=='Amtsblatt').length
   const line=create(table,'tr')
   create(line,'td',y);create(line,'td',String(n))
   const found=rs.filter(r=>r[4]===y&&r[1]!=='Amtsblatt'&&covered?.has(r)).length
   create(line,'td',covered&&(y>=2026||loadedYears.has(y))?String(found):'–')
  }
  create(history,'small','Ohne Amtsblätter und reine Tagesordnungstitel. Ein Strich bedeutet, dass der Archivjahrgang nicht geladen ist.')
  create(area,'p','Haushaltsplan 2026 '+(plans.some(p=>p.name===c)?'auswertbar':'nicht ausgewertet')+' · Gremienverzeichnis '+(councils[c]?.g?'vorhanden':'nicht erfasst')+' · '+rs.filter(r=>authors.get(r)?.names?.length).length+' Einträge mit Fraktionsbezug')
  create(area,'small','Sitzungen und Vorlagen können denselben Vorgang betreffen. Ausschussberatungen sind keine zusätzlichen Anträge. Der Trendvergleich nutzt weiterhin seine feste Vergleichsgruppe. Fehlende Daten erlauben keine Aussage über die Tätigkeit des Rats.')
 }
 sel.onchange()
}
function rrRegion(target,events,filter,matches){
 if(filter&&filter!=='region'||!events)return 0
 const list=(events.sessions||[]).filter(s=>matches([s.body,s.day,...(s.items||[]).map(x=>x[1])].join(' '))).sort((a,b)=>b.day.localeCompare(a.day))
 if(!list.length&&!events.error)return 0
 const box=document.createElement('details'),head=document.createElement('summary')
 head.textContent='Region Stuttgart · '+list.length+' Termine'+(events.error?' · Abruf offen':' · Stand '+events.checked.split('-').reverse().join('.'))
 box.append(head);target.append(box)
 for(const s of list){
  const p=document.createElement('p'),a=document.createElement('a')
  a.href=s.url;a.target='_blank';a.rel='noopener noreferrer'
  a.textContent=s.day.split('-').reverse().join('.')+' · '+s.time+' · '+s.body+' ↗'
  p.append(a);box.append(p)
  if(!s.items?.length)p.append(' · Tagesordnung in der Quelle prüfen')
  for(const x of s.items||[]){const line=document.createElement('div');line.textContent=x[0]+' · '+x[1];p.append(line)}
 }
 return list.length
}
