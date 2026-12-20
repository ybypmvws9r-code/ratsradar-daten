let askSequence=0
async function showSources({text,raw,places,place,party,state,data,authors,snapshot,county,ready,ft,councils,budgets,labels,norm,esc,stop}){
 const seq=++askSequence
 const facts=document.getElementById('askFacts'),sources=document.getElementById('askSources')
 facts.replaceChildren();sources.replaceChildren()
 const node=(p,t,v)=>{const a=document.createElement(t);if(v!=null)a.textContent=v;p.append(a);return a}
 const link=(p,u,title)=>{if(!/^https:\/\//.test(u))return;const a=node(p,'a',title+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer'}
 const num=(v,d=0)=>v.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d})
 const eur=v=>num(v)+' €'
 const towns=Object.keys(councils).filter(c=>(!place||place===c)&&(!places.length||places.includes(c)))
 const scoped=!!(place||places.length)
 if(!towns.length){node(facts,'p','Ortsfilter und Frage nennen unterschiedliche Kommunen. Bitte den Filter zurücksetzen.');return}
 const years=raw.match(/\b20(?:2\d|1\d)\b/g)||[]
 const intent=norm(raw)
 const council=/sitz(e|verteilung|zahl)|mandat|gemeinderatswahl|wahl(ergebnis)? |gremien|ausschuss|ausschuss(e)?|ratsmitglied|im rat vertreten/.test(intent)
 const wastewater=/(?:abwasser|niederschlagswasser|regenwasser|schmutzwasser|trinkwasser|\bwasser)(?:geb[üu]e?hr|preis|tarif)|(?:wasser|abwasser).*grundgeb|grundgeb.*wasser|musterhaushalt.*wasser/i.test(raw)
 if(wastewater&&!party&&!state)rrFeeAnswer(facts,raw,scoped?towns:[],years,node,link)
 const budget=/kost|aufwand|aufwendung|ausgab|ausgeb|ausgegeb|ausgeben|gibt|geben|euro|€|pro kopf|einwohner|deckungs|netto|ertrag|haushalt|budget|veranschlag|planansatz|zuschuss|produktgruppe|finanz/.test(intent)
 const selected=budgets.filter(d=>towns.includes(d.name))
 const single=towns.length===1
 const extra=(p,name)=>{const d=node(p,'details');node(d,'summary',name);return d}
 const showRows=(p,items,render)=>{
  let index=0
  function page(){
   items.slice(index,index+15).forEach(item=>render(node(p,'article'),item));index+=15
   if(index<items.length){const b=node(p,'button','Weitere anzeigen');b.onclick=()=>{b.remove();page()}}
  }
  page()
 }
 const aliases={'3650':/kinderbetreu|\bkita|kinderga(rt|ert)|kindertages|kinderkripp|kindertageseinrichtung/,'1260':/feuerwehr/,'2720':/bucherei|bibliothek/,'2110':/\bschulen?\b|grundschule/,'5470':/opnv|nahverkehr/,'5410':/gemeindestrass/,'4240':/schwimmbad|hallenbad/}
 const codes=Object.keys(labels).filter(k=>text.includes(k)||text.includes(norm(labels[k]))||aliases[k]?.test(text))
 const code=codes.find(k=>text.includes(k))||codes.sort((a,b)=>labels[b].length-labels[a].length)[0]
 const lines=(o)=>Object.entries(o||{}).map(([k,v])=>k+(v==null?'':' '+v)).join(' · ')
 if(single&&!state&&!party){
  const c=towns[0],d=selected[0]
  node(facts,'small',c+' · '+data.filter(r=>r[0]===c).length+' Einträge · '+(snapshot.cities?.[c]?.docs||0)+' PDFs · '+(d?Object.keys(d.values).length:0)+' Planwerte · Wahl 2024')
 }
 if(!wastewater&&code&&(budget||!council)&&!party&&!state){
  const p=node(facts,'article');node(p,'small','PLAN 2026 · PRODUKTGRUPPE '+code)
  node(p,'h3',labels[code])
  const per=/einwohner|pro kopf/.test(intent),cover=/deckungsgrad|kostendeckung/.test(intent),net=/netto/.test(intent),income=/ertrag|einnahmen/.test(intent),gap=/deckungslucke|zuschussbedarf/.test(intent)
  const metric=cover?'Kostendeckung':net?'Nettoressourcenbedarf':gap?'Deckungslücke':income?'Ordentliche Erträge':'Ordentlicher Aufwand'
  const all=selected.filter(d=>d.values[code]).map(d=>{
   const [a,e,page,n]=d.values[code]
   const value=cover?(a?100*e/a:null):(net?n:gap?a-e:income?e:a)/(per?d.pop:1)
   return {d,a,e,page,n,value}
  }).filter(x=>Number.isFinite(x.value)).sort((a,b)=>(/wenigsten|niedrigst|geringst/.test(intent)?1:-1)*(b.value-a.value))
  if(years.length&&!years.includes('2026'))node(p,'p','Zum angefragten Jahr liegen keine strukturierten Planzahlen vor. Zum Vergleich folgt der Ansatz 2026.')
  const missing=towns.filter(c=>!all.some(x=>x.d.name===c))
  if(missing.length)node(p,'p','Kein vergleichbarer Wert für '+(missing.length<=4?missing.join(', '):missing.length+' Kommunen')+'. Fehlende Angaben zählen nicht als null.')
  if(all.length){
   const val=x=>cover?num(x.value,2)+' %':per?num(x.value,2)+' €/EW':eur(x.value)
   const top=all[0]
   node(p,'p',top.d.name+' · '+metric+(per&&!cover?' je Einwohner':'')+' 2026: '+val(top)).className='answerLine'
   if(!single)node(p,'p',all.length+' von '+towns.length+' Kommunen mit vergleichbaren Werten. '+(cover?'Ordentliche Erträge geteilt durch ordentlichen Aufwand.':''))
   for(const x of all){
    const {d,a,e,page,n}=x
    const box=single?p:extra(p,d.name+' · '+val(x))
    for(const [k,v] of [['Ordentlicher Aufwand',eur(a)],['Ordentliche Erträge',eur(e)],['Deckungslücke',eur(a-e)],['Nettoressourcenbedarf',eur(n)],['Aufwand je Einwohner',num(a/d.pop,2)+' €'],['Anteil am Gesamtaufwand',num(100*a/d.total,2)+' %']]){
     const row=node(box,'div');row.className='factRow';node(row,'span',k);node(row,'b',v)
    }
    node(box,'p',d.status+' · '+num(d.pop)+' Einwohner am 31.12.2025')
    link(box,d.url+'#page='+page,'Haushaltsplan · PDF S. '+page+(d.id===15&&code==='3650'?'–188':''))
   }
   node(p,'small','Grundplan ohne Nachträge. Der Nettoressourcenbedarf berücksichtigt zusätzlich interne und kalkulatorische Positionen. Keine Ist-Ausgaben.')
  }
 }
 if(scoped&&(!raw.trim()||budget&&!code)&&!state&&!party){
  for(const d of selected){
   const box=extra(facts,d.name+' · Haushaltsplan 2026 · '+eur(d.total)+' Gesamtaufwand')
   for(const [k,[a,e,page]] of Object.entries(d.values)){
    const row=node(box,'div');row.className='factRow';link(row,d.url+'#page='+page,k+' '+labels[k]);node(row,'b',eur(a))
   }
  }
  if(!selected.length)node(facts,'p','Für die Auswahl liegt kein ausgewerteter Haushaltsplan vor.')
 }
 if(council||scoped&&!raw.trim()){
  const p=node(facts,'article');node(p,'h3','Rat und Wahl')
  const match=k=>!party||norm(k).includes(norm(party.split('/')[0]))||party==='Grüne'&&/grun/.test(norm(k))
  for(const c of towns.sort((a,b)=>a.localeCompare(b,'de'))){
   const d=councils[c],seats=Object.entries(d.wahl),total=seats.reduce((s,[,v])=>s+v,0)
   const chosen=seats.filter(([k])=>match(k))
   const summary=c+' · Wahl 2024 · '+(party?(chosen.length?lines(Object.fromEntries(chosen)):'keine separate Angabe'):total+' Sitze')
   const box=single?node(p,'div'):extra(p,summary)
   if(single)node(box,'p',summary).className='answerLine'
   node(box,'p',lines(d.wahl));link(box,'https://daten.statistik-bw.de/genesisonline/online/table/14431-0004','Wahlstatistik 2024')
   if(d.url){
    node(box,'h4','Ratsportal · '+(d.g.Gemeinderat?d.g.Gemeinderat+' Mitglieder':'Gemeinderat'))
    node(box,'p',Object.keys(d.s).length?'Zugeordnet: '+lines(d.s):'Gruppenverzeichnis ohne gesicherte Sitzverteilung: '+(lines(d.f)||'keine Angaben'))
    const groups=Object.entries(d.g).filter(([k])=>k!=='Gemeinderat')
    if(groups.length)node(box,'p','Weitere Gremien: '+lines(Object.fromEntries(groups)))
    link(box,d.url,'Ratsportal')
   }
  }
 }
 const omit=new Set('viel hoch kostet kinderbetreuungskosten je einwohner teuer gibt geben meiste meisten wenigsten vergleiche vergleich ausgaben aufwand kosten pro kopf aus welche gemeinden kommunalen kommune kommunen thema eintrage suche finde pdf vorlagen dokumente dokument vorlage steht stehen mehr am'.split(' '))
 const tokens=(raw.toLowerCase().match(/[a-zäöüß0-9]+/g)||[]).filter(w=>{
  const k=norm(w)
  return k.length>=2&&!places.some(c=>norm(c).split(/[^a-z]+/).includes(k))&&!stop.has(k)&&!omit.has(k)&&!years.includes(w)&&!['grunen','grune','cdu','spd','afd','fdp'].includes(k)
 })
 const query=code&&budget?labels[code]:tokens.join(' ')||(!council&&!scoped&&!party&&!state?raw.trim():'')
 if(!raw.trim()&&!scoped&&!party)node(sources,'small','Alle vorhandenen Quellen · Suchbegriff eingeben oder Auswahl einschränken.')
 if(council&&!budget&&raw.trim())return
 if(state)return
 const plan=rrPlan(query)
 if(code==='3650'&&budget){plan.words=['kinderbetreuung'];plan.sets=[['kinderbetreu','kita','kindergarten','kindergärten','kindertages','kinderkrippe']]}
 const ok=r=>towns.includes(r[0])&&(!years.length||years.includes(String(r[4])))&&(!party||authors.get(r)?.names.some(g=>norm(g).includes(norm(party.split('/')[0]))))
 const matched=data.filter(r=>ok(r)&&(!query||rrMetadata(plan,query,r.slice(0,5).join(' '))))
 const meta=extra(sources,'RIS und Amtsblätter · '+matched.length+' Einträge')
 meta.open=!!query&&matched.length>0&&(wastewater||matched.length<=4&&!code)
 showRows(meta,matched,(a,r)=>{
  node(a,'small',r[0]+' · '+r[4]+' · '+r[1]+' '+r[2]);node(a,'h4',r[3]);link(a,r[5],'Originalvorgang')
 })
 if(!scoped&&query){
  const k=await county; if(seq!==askSequence)return
  const relevant=s=>rrMetadata(plan,query,s)
  const results=[]
  for(const s of k?.sessions||[]){
   const all=relevant(s.title+' '+s.date+' '+s.groups.join(' '))
   const found=s.items.filter(i=>all||relevant([i.top,i.title,...Object.values(i.vo),...Object.values(i.docs)].join(' ')))
   if(all||found.length||relevant(Object.values(s.docs).join(' ')))results.push([s,found])
  }
  const news=[...document.querySelectorAll('#kRegion li,#kBackup li')].filter(li=>relevant(li.textContent))
  const block=extra(sources,'Kreis & Region · '+results.length+' Sitzungen · '+news.length+' weitere Einträge')
  for(const [s,tops] of results){
   const item=node(block,'article')
   link(item,'https://eslra-sitzungsdienst.komm.one/bi/'+s.id,s.date+' · '+s.title)
   for(const top of tops)node(item,'p',top.top+' · '+top.title)
  }
  for(const li of news){
   const a=li.querySelector('a'),item=node(block,'article')
   if(a)link(item,a.href,li.textContent);else node(item,'p',li.textContent)
  }
  const b=node(block,'button','„'+query+'“ in Kreis & Region suchen')
  b.onclick=()=>{document.getElementById('extraTab').click();const field=document.getElementById('extraQ');document.getElementById('kSelect').value='';field.value=query;field.dispatchEvent(new Event('input',{bubbles:true}))}
 }
 if(plan.words.some(w=>w.length<2||/\d/.test(w))){
  node(sources,'small','PDF-Volltext nur für Wörter ohne Ziffern. Zahlen und Aktenzeichen werden über die Metadaten gesucht.');return
 }
 const pdf=extra(sources,'PDF-Suche läuft …')
 try{
  await ready
  if(seq!==askSequence)return
  for(const y of new Set(years.filter(y=>+y<2026))){
   if(!ft.yearInfo(y))node(pdf,'small',y+' · Nur Metadaten verfügbar. ')
   else try{await ft.includeYear(y)}catch{node(pdf,'small',y+' · PDF-Archiv konnte nicht geladen werden. ')}
  }
  if(!years.length)node(pdf,'small','Weitere Jahrgänge unter „Suche & Anträge“ im PDF-Archiv aktivieren.')
  const hits=(await ft.lookup(plan)).filter(([r])=>ok(r))
  if(seq!==askSequence)return
  const distinct=new Set(hits.flatMap(([,links])=>links.map(x=>x[0])))
  const scope=years.length?[...new Set(years)].join(', '):ft.yearLabel()
  pdf.firstChild.textContent='PDF-Suche '+scope+' · '+distinct.size+(distinct.size===1?' PDF':' PDFs')+' in '+hits.length+(hits.length===1?' Vorgang':' Vorgängen')
  if(query)node(pdf,'small','Der Index enthält Wörter und Fundseiten. Bitte den Zusammenhang im Original prüfen.')
  showRows(pdf,hits,(a,[r,links])=>{
   node(a,'small',r[0]+' · '+r[4]+' · '+r[2]);node(a,'h4',r[3])
   links.forEach(([u,pages,same],i)=>{
    const row=node(a,'div')
    if(!pages.length){link(row,u,'PDF '+(i+1));return}
    link(row,u.split('#')[0]+'#page='+pages[0],'PDF '+(i+1)+' · S. '+pages.slice(0,6).join(', ')+(pages.length>6?' …':''))
    if(!same)node(row,'small',' Begriffe über mehrere Seiten verteilt')
   })
  })
 }catch(e){pdf.firstChild.textContent='PDF-Index konnte nicht durchsucht werden.'}
}
