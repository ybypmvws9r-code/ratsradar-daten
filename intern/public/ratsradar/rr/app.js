async function init(data,index,stats,subjects){
 const snapshot=await request('./ft/status.json').then(x=>x.json()).catch(()=>({}))
 const batch=snapshot.pilot?.bulletins||{}
 const additions=(batch.rows||[]).filter(r=>r[1]==='Amtsblatt'&&safeLink(r[5])&&r[4]===2026)
 data.push(...additions)
const el=id=>document.getElementById(id), q=el('q'),city=el('city'),kind=el('kind'),year=el('year')
const rules=[["Haushalt", "haushalt(s| |$|[-/])|etatentwurf"], ["Bebauungspläne", "bebauungsplan|bebauungspläne|b-plan"], ["Kinderbetreuung", "kindertages|kindergarten|kindergärten|kita|krippenpl|kinderbetreuung|kindertagheim"], ["Schulen", "schule|schulbau|schulstandort|schulzentrum|schulweg|schulhof|schulsanierung|gymnasium|gymnasien"], ["Ganztag", "ganztag|schulkindbetreuung|kernzeitbetreuung"], ["Feuerwehr", "feuerwehr|löschfahrzeug|drehleiter|löschgruppen"], ["Wasserversorgung", "wasserversorgung|trinkwasser|wasserleitung|wasserwerk|wasserpreis"], ["Abwasser", "abwasser|kanalisation|kanalsanierung|kläranlage|klärwerk|entwässerung"], ["Hochwasserschutz", "hochwasser|starkregen|überflutung"], ["Klimaschutz", "klimaschutz|klimaneutral|klimaanpassung|klimafolgen"], ["Wärmeversorgung", "wärmeplan|wärmenetz|nahwärme|fernwärme|wärmeversorgung"], ["Photovoltaik", "photovoltaik|fotovoltaik|solarstrom|solaranlage|pv[- ]?anlage|balkonkraftwerk"], ["Windenergie", "windenergie|windkraft|windrad|windräder"], ["Radverkehr", "radweg|radwege|radverkehr|fahrrad|radschnell|radstreifen"], ["Fußverkehr", "fußverkehr|gehweg|fußgänger|zebrastreifen"], ["Bus & Bahn", "öpnv|buslinie|bushaltestell|busverkehr|s-bahn|bahnverkehr|nahverkehr|stadtbahn|bahnhof"], ["Straßenbau", "straßenbau|straßensanierung|straßenbelag|fahrbahn|ausbau der .*straße|sanierung .*straße"], ["Parken", "parkraum|parkplatz|parkplätze|parkhaus|parkgebühr|stellplatz|stellplätze|parkierung"], ["Verkehrssicherheit", "tempo ?30|verkehrssicher|verkehrsberuhig|geschwindigkeits|schulweg"], ["Wohnen", "wohnung|wohnraum|wohnbau|wohnen|mietspiegel|wohngebiet"], ["Gewerbe", "gewerbegebiet|gewerbefläche|wirtschaftsförderung|gewerbepark"], ["Grundsteuer", "grundsteuer"], ["Gewerbesteuer", "gewerbesteuer"], ["Digitalisierung", "digitalis|onlinezugang|e-government|digitale[nrs]? (verwaltung|infrastruktur|schule)"], ["Glasfaser", "breitband|glasfaser"], ["Sportstätten", "sporthalle|turnhalle|sportplatz|sportanlage|sportstätte|stadion|sportzentrum"], ["Bäder", "freibad|hallenbad|schwimmbad|bäderbetrieb"], ["Spielplätze", "spielplatz|spielplätze|spielraum"], ["Jugend", "jugend|jugendhaus"], ["Senioren", "senior|altenpflege|pflegeheim|altenhilfe"], ["Gesundheit", "gesundheit|klinikum|krankenhaus|arztpraxis|ärztehaus|ärztlich"], ["Büchereien", "bücherei|bibliothek"], ["Kultur", "kultur|theater|museum|musikschule|museen"], ["Ehrenamt", "ehrenamt|bürgerschaftliches engagement|vereinsförderung"], ["Beteiligung", "bürgerbeteiligung|einwohnerbeteiligung|bürgerentscheid|bürgerbegehren|beteiligung der bürger"], ["Integration", "geflüchtet|flüchtling|asyl|integration|anschlussunterbringung"], ["Wald", "forst|gemeindewald|stadtwald|waldbewirtschaftung"], ["Friedhöfe", "friedhof|friedhöfe|bestattung|grabfeld"], ["Abfall", "abfall|müll|wertstoff"], ["Barrierefreiheit", "barrierefrei|barrierearm"], ["Stadtentwicklung", "stadtentwicklung|gemeindeentwicklung|stadtplanung|ortsmitte|innenstadt|städtebau"], ["Flächennutzung", "flächennutzungsplan"], ["Bauanträge", "bauantrag|bauanträge|bauvoranfrage|baugenehmigung|baugesuch"], ["Rathaus", "rathaus|rathäuser"], ["Spenden", "spenden|zuwendungen|sponsoring"], ["Jahresabschluss", "jahresabschluss|jahresergebnis|jahresrechnung|jahresabschlüsse"], ["Wirtschaftsplan", "wirtschaftsplan|wirtschaftspläne"], ["Gebühren", "gebühr|entgeltordnung"], ["Wahlen", "kommunalwahl|bundestagswahl|landtagswahl|bürgermeisterwahl|gemeinderatswahl|europawahl"]].map(([label,pattern])=>[label,new RegExp(pattern,'iu')])
const topics=new Map(data.map((r,i)=>[r,rules.filter(([,re])=>re.test(subjects[i]??r[3])).map(([label])=>label)]))
const fmt=n=>n.toLocaleString('de-DE'),years=index.years;
 const de=n=>n.toLocaleString('de-DE'),date=d=>d.split('-').reverse().join('.');
 kind.add(new Option('Amtsblatt · Tagesordnung','Amtsblatt'))
 const paper=document.createElement('details')
 paper.className='panel';paper.style.cssText='padding:12px 16px;margin:12px 0;background:#e4f0e9;border-radius:12px'
 const sumPaper=document.createElement('summary')
 sumPaper.textContent='Amtsblätter 2026 · '+additions.length+' Einträge aus Wendlingen und Reichenbach'
 paper.append(sumPaper)
 const explain=document.createElement('p')
 explain.textContent='Redaktionelle Kurztitel öffentlicher Tagesordnungen. Eine Einladung belegt keinen Beschluss. Bei neuen Ausgaben sind automatisch erkannte Themen nur eine Auswahl. Fehlende Themen bitte in der verlinkten Ausgabe prüfen. Die vollständigen Amtsblätter sind von der PDF-Suche ausgenommen.'
 paper.append(explain)
 for(const [town,v] of Object.entries(batch.report||{})){
  const line=document.createElement('p'),a=document.createElement('a')
  a.href=v.archive;a.rel='noopener noreferrer';a.target='_blank';a.textContent=town+' ↗'
  line.append(a,' · '+(v.issues||0)+' Ausgaben · '+additions.filter(r=>r[0]===town).length+' Einträge'+(v.errors?' · Abruf unvollständig':''))
  paper.append(line)
 }
 const show=document.createElement('button');show.textContent='Nur Amtsblätter anzeigen'
 show.onclick=()=>{el('reset').click();kind.value='Amtsblatt';update()}
 paper.append(show);el('statusText').parentElement.after(paper)
 const standard=data.filter(r=>r[1]!=='Nur Tagesordnungstitel');
 const totals=new Map();
 for(const r of standard){
  if(!totals.has(r[0]))totals.set(r[0],years.map(()=>0))
  totals.get(r[0])[years.indexOf(r[4])]++
 }
 const range=years[0]+'–'+years.at(-1),ordered=[...totals.keys()].sort((a,b)=>a.localeCompare(b,'de'));
 document.querySelector('nav small').textContent='Version 0.9.5 · Intern · Datenstand '+date(index.date);
 document.querySelector('.intro small').textContent=index.comparison[0]+'–'+index.comparison.at(-1)+' · '+stats[1].length+' KOMMUNEN';
 el('sampleCount').textContent=de(stats[0].reduce((a,b)=>a+b,0));
 document.querySelector('header small').textContent=totals.size+' KOMMUNEN · '+de(standard.length)+' EINTRÄGE · '+range;
 el('statusText').textContent=totals.size+' von 44 Kommunen · '+range+' mit Lücken';
 const sum=v=>v.reduce((a,b)=>a+b,0);
 for(const name of ordered)city.add(new Option(name+' ('+sum(totals.get(name))+')',name))
 for(const y of [...years].reverse())year.add(new Option(y,y));
 const table=el('coverage').querySelector('table');
 function line(c,vals,click){
  const tr=table.insertRow();tr.insertCell().textContent=c;
  vals.forEach((v,j)=>{
   const cell=tr.insertCell();
   if(click&&v){
    const btn=document.createElement('button');btn.textContent=de(v);btn.dataset.city=c;btn.dataset.year=years[j];cell.append(btn)
   }else cell.textContent=v?de(v):'–'
  });
 }
 line('Kommune',years);
 for(const name of ordered)line(name,totals.get(name),true);
 line('Gesamt',years.map((_,j)=>[...totals.values()].reduce((s,v)=>s+v[j],0)));
 for(const dir of document.querySelectorAll('.dir')){
  const name=dir.querySelector('strong').textContent;
  const meta=index.files.find(entry=>entry.city===name);
  if(!meta){if(additions.some(r=>r[0]===name))dir.querySelector('span').textContent='Amtsblatt 2026 · '+additions.filter(r=>r[0]===name).length+' Einträge';continue}
  const text=dir.querySelector('span');
  text.textContent=de(sum(totals.get(name)))+' · '+(meta.checked?'Geprüft '+date(meta.checked):'Archiv 14.12.2026')+(meta.error?' · Abruf fehlgeschlagen '+date(meta.error):'');
 }

let mode=0,active='',annual=[]
const radar=el('radar'),modes=[...el('modes').children]
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b}
function selectTopic(label){
 active=label;radar.open=false;update()
 el('focusbar').scrollIntoView({block:'start'})
}
function unselect(){active='';radar.open=true;update();radar.scrollIntoView()}
el('back').onclick=el('clear').onclick=unselect
radar.ontoggle=()=>{if(radar.open&&active){active='';update()}}
modes.forEach((b,i)=>b.onclick=()=>{mode=i;update()})
function series(label){
 const box=document.createElement('div');box.className='series'
 const vals=annual.map(rs=>rs.length?rs.filter(r=>topics.get(r).includes(label)).length:null)
 const max=Math.max(1,...vals)
 vals.forEach((v,i)=>{
 const col=document.createElement('span')
 col.innerHTML='<span>'+(v===null?'–':fmt(v))+'</span><i style="height:'+Math.round(30*v/max)+'px"></i>'+years[i]
 box.append(col)
 })
 return box
}
el('prior').onchange=update
function analyze(base){
 const y=year.value,rolling=y.startsWith('d'),days=rolling?Number(y.slice(1)):0
 const end=Date.parse(index.date),ms=86400000
 const current=Number(y)||years.at(-1)
 modes[2].disabled=y==='2022'
 modes[2].title=y==='2022'?'Kein früheres Vergleichsjahr im Bestand':''
 if(y==='2022'&&mode===2)mode=0
 const prior=el('prior')
 el('compare').hidden=mode!==2||rolling
 if(prior.dataset.year!=current){
 prior.dataset.year=current
 prior.replaceChildren(...years.filter(y=>y<current).reverse().map(y=>new Option(y,y)))
 if(current===2022)prior.add(new Option('Kein früheres Jahr','2021'))
 }
 const period=offset=>base.filter(r=>{
 if(!rolling)return r[4]===(offset?Number(prior.value):current)
 if(!r[8])return false
 const age=(end-Date.parse(r[8]))/ms
 return age>=offset*days&&age<(offset+1)*days
 })
 annual=years.map(v=>base.filter(r=>r[4]===v))
 const selection=y?period(0):base
 let rows=mode===2?period(0):selection,prev=[]
 let desc=mode===0?'Größe und Zahl zeigen die Treffer pro Thema.': 'Größe und Zahl zeigen die Kommunen pro Thema.'
 if(mode===2){
  prev=period(1)
  const before=new Set(prev.map(r=>r[0])),common=new Set(rows.map(r=>r[0]).filter(c=>before.has(c)))
  rows=rows.filter(r=>common.has(r[0]));prev=prev.filter(r=>common.has(r[0]))
  desc=(rolling?'Letzte '+days+' Tage im Vergleich zu den '+days+' Tagen davor':current+' gegenüber '+prior.value)+' · '+common.size+' gemeinsame Kommunen · Zuwachs in Prozentpunkten ab 3 Treffern. Die Trefferliste wird erst bei Themenwahl auf das Bezugsjahr beschränkt.'
 }
 const tally=rs=>{
  const map=new Map()
  for(const r of rs)for(const label of topics.get(r)){
   if(!map.has(label))map.set(label,{label,n:0,c:new Set()})
   const a=map.get(label);a.n++;a.c.add(r[0])
  }
  return map
 }
 const past=tally(prev)
 const all=[...tally(rows).values()]
 for(const t of all){
 t.metric=mode===0?t.n:mode===1?t.c.size:100*(t.n/rows.length-(past.get(t.label)?.n||0)/prev.length)
 t.display=mode===2?'+'+t.metric.toLocaleString('de-DE',{maximumFractionDigits:2}):fmt(t.metric)
 }
 const top=all.filter(t=>mode!==2||(t.metric>0&&t.n>=3)).sort((a,b)=>b.metric-a.metric||b.n-a.n||a.label.localeCompare(b.label,'de')).slice(0,20)
 modes.forEach((b,i)=>b.setAttribute('aria-pressed',mode===i))
 el('basis').textContent=desc+' Basis '+fmt(rows.length)+' Einträge.'+(rolling?' Nur mit Tagesdatum.':'')+(mode===2?' Vorperiode '+fmt(prev.length)+'.':'')
 el('radar').querySelector('summary').textContent=mode===2?'Themenradar · Zunahme':'Themenradar'
 const cloud=el('cloud'),ranks=el('ranks')
 cloud.replaceChildren();ranks.replaceChildren()
 el('ranking').hidden=!top.length
 if(!top.length)cloud.textContent=mode===2?'Kein vergleichbarer Zuwachs. Anderen Zeitraum wählen.':'Keine zugeordneten Themen für diese Auswahl.'
 const order=[]
 top.forEach((t,i)=>{
 const b=button(t.label,()=>selectTopic(t.label))
 const sup=document.createElement('sup');sup.textContent=t.display;b.append(sup)
 b.title=t.n+' Treffer · '+t.c.size+' Kommunen'
 b.style.color=['#0a534d','#a04929','#256581','#53702c','#116f69'][i%5]
 b.style.setProperty('--topic-weight',Math.sqrt(t.metric/top[0].metric))
 if(i%2)order.unshift(b);else order.push(b)
 const rank=button('',()=>selectTopic(t.label))
 rank.innerHTML='<span>'+(i+1)+'. '+t.label+'</span><span>'+fmt(t.n)+' Treffer<br>'+t.c.size+(t.c.size===1?' Kommune':' Kommunen')+(mode===2?'<br>'+t.display+' Pp.':'')+'</span>'
 rank.append(series(t.label));ranks.append(rank)
 })
 cloud.append(...order)
 el('focusbar').hidden=!active
 if(active){
 rows=rows.filter(r=>topics.get(r).includes(active))
 el('chosen').textContent=active+' · '+fmt(rows.length)+' Treffer'
 el('history').textContent='Jahreswerte ohne Zeitfilter'+(mode===2?' · Treffer oben nur für gemeinsame Kommunen':'')
 el('history').append(series(active))
 }
 return active?rows:selection
}

let limit=20
document.querySelectorAll('#coverage button').forEach(btn=>btn.onclick=()=>{
 clearAuthors();q.value=kind.value='';el("agenda").checked=false;
 mode=0;active='';radar.open=false;city.value=btn.dataset.city;year.value=btn.dataset.year
 el('coverage').open=false;ft.reset();el('count').scrollIntoView({block:'center'})
})

const authorMap=buildAuthors(data)
for(const row of additions)authorMap.set(row,{names:[],joint:false,evidence:'',related:false,typed:false})
factionRadar(data,authorMap,ordered,years,snapshot)
const filters=['actor','scope','certainty'].map(el)
const [actor,scope,certainty]=filters
const labels=new Set([...authorMap.values()].flatMap(a=>a.names))
for(const name of [...labels].sort((a,b)=>a.localeCompare(b,'de')))actor.add(new Option(name,name))
function clearAuthors(){filters.forEach(f=>f.value='')}
for(const f of filters)f.onchange=update
el('clearAuthors').onclick=()=>{clearAuthors();update()}
function accepts(a){
 if(actor.value&&!a.names.includes(actor.value))return false
 if(scope.value==='political'&&!a.typed||scope.value==='joint'&&!a.joint||scope.value==='related'&&!a.related)return false
 if(certainty.value==='known')return !!a.names.length&&!a.ref
 if(certainty.value==='linked')return !!a.ref
 if(certainty.value==='unknown')return a.related&&!a.names.length
 return true
}
function attribution(a){
 const box=document.createElement('div')
 box.className='attribution'+(a.ref?' inferred':!a.names.length?' neutral':'')
 if(!a.related){box.textContent='Kein Antrag im Titel oder Dokumenttyp erkannt';return box}
 const line=document.createElement('div')
 line.textContent=a.multi?'Sammelpunkt · mehrere Anträge':(a.joint?'Gemeinsamer Antrag':a.typed?'Antragsteller':'Antragsteller des erwähnten Antrags')+(a.ref?' · abgeleitet':'')
 box.append(line)
 for(const name of a.names)box.append(button(name,()=>{actor.value=name;update();el('count').scrollIntoView()}))
 if(!a.names.length)box.append('Antragsteller unbekannt')
 if(a.ref){
  const link=document.createElement('a')
  link.href=a.ref[5];link.target='_blank';link.rel='noopener noreferrer'
  link.textContent='Quelle '+a.ref[2]+' ↗'
  box.append(link)
  const note=document.createElement('div');note.textContent='Nummer, Jahr und Titel stimmen überein. Bitte in der Vorlage prüfen.';box.append(note)
 }else if(a.evidence)box.append('Quelle · '+a.evidence)
 return box
}
const ft=fullText(data,el,update)
const geo094={"Aichwald": [48.7503, 9.387], "Altbach": [48.7227, 9.3808], "Altdorf": [48.5942, 9.2716], "Altenriet": [48.5914, 9.2219], "Bempflingen": [48.5718, 9.2683], "Beuren": [48.5693, 9.4041], "Bissingen an der Teck": [48.5991, 9.4915], "Denkendorf": [48.6955, 9.3167], "Dettingen u.T.": [48.6167, 9.45], "Erkenbrechtsweiler": [48.5566, 9.4321], "Esslingen am Neckar": [48.7394, 9.3061], "Filderstadt": [48.657, 9.2205], "Frickenhausen": [48.5935, 9.3601], "Gro\u00dfbettlingen": [48.5905, 9.3078], "Hochdorf": [48.6928, 9.4649], "Holzmaden": [48.6333, 9.5167], "Kohlberg": [48.5584, 9.3358], "Leinfelden-Echterdingen": [48.6941, 9.1681], "Lenningen": [48.5581, 9.4663], "Lichtenwald": [48.75, 9.4833], "Neckartailfingen": [48.6117, 9.2637], "Neckartenzlingen": [48.5898, 9.2348], "Neidlingen": [48.5787, 9.5645], "Neuffen": [48.5546, 9.3755], "Neuhausen a.d.F.": [48.6833, 9.2833], "N\u00fcrtingen": [48.6256, 9.342], "Oberboihingen": [48.65, 9.3667], "Ohmden": [48.646, 9.527], "Owen": [48.5874, 9.4498], "Plochingen": [48.7107, 9.4195], "Schlaitdorf": [48.6043, 9.2227], "Weilheim a. d. Teck": [48.6157, 9.5375], "Wernau (Neckar)": [48.6931, 9.4153]}
const comparison=el('spread')
const shareFields=[q,city,year,kind,...filters,el('where'),el('ftType'),el('agenda'),el('rrExpand')]
function compareTopics(groups,rows){
 const box=el('summary')
 box.replaceChildren()
 comparison.hidden=!rows.length||(!q.value.trim()&&groups.size<2)
 if(comparison.hidden)return
 comparison.querySelector('summary').textContent=(q.value.trim()?'Themenvergleich':'Treffer nach Kommune')+' · '+groups.size+' '+(groups.size===1?'Ort':'Orte')
 const sorted=[...groups].sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b,'de'))
 const node=(p,t,v)=>{const a=document.createElement(t);if(v!=null)a.textContent=v;p.append(a);return a}
 const action=(p,v,fn)=>{const b=node(p,'button',v);b.onclick=fn;return b}
 const select=c=>{city.value=c;update();comparison.scrollIntoView({block:'start'})}
 const tools=node(box,'div');tools.className='line'
 if(city.value)action(tools,'Alle Kommunen',()=>select(''))
 if(q.value.trim()&&!active){
 action(tools,'Suchlink anzeigen',()=>{
  const params=new URLSearchParams()
  for(const f of shareFields)params.set(f.id,f.type==='checkbox'?Number(f.checked):f.value)
  const field=el('rrLink')||node(tools,'input')
  field.id='rrLink';field.readOnly=true;field.setAttribute('aria-label','Direktlink mit Suchtext und Filtern, ohne Kennwort')
  field.value='https://ybypmvws9r-code.github.io/ratsradar-daten/ratsradar-intern.html#'+params
  field.focus();field.select()
  if(!tools.querySelector('small'))node(tools,'small','Link kopieren und intern teilen. Er enthält Suchtext und Filter. Das Kennwort bleibt erforderlich.')
 })
 }
 node(box,'p','Treffer je Kommune und letztes erfasstes Datum. Mehrere Einträge können denselben Vorgang betreffen. PDF-Inhalte sind nur für 2026 erfasst. Eine Erwähnung belegt keinen Beschluss.')
 const counts=new Map(),parties=new Map()
 for(const r of rows){
  counts.set(r[4],(counts.get(r[4])||0)+1)
  const a=authorMap.get(r)
  if(a?.related)for(const n of new Set(a.names))parties.set(n,(parties.get(n)||0)+1)
 }
 const chips=node(box,'div');chips.className='line'
 for(const [y,n] of [...counts].sort())action(chips,y+' · '+n,()=>{year.value=year.value===String(y)?'':String(y);update()})
 if(year.value)action(chips,'Alle Jahre',()=>{year.value='';update()})
 if(parties.size){
 node(box,'p','Zugeordnete Antragsteller · einschließlich abgeleiteter Zuordnungen und Mehrfachnennungen')
 const names=node(box,'div');names.className='line'
 for(const [name,n] of [...parties].sort((a,b)=>b[1]-a[1]))action(names,name+' · '+n,()=>{actor.value=actor.value===name?'':name;update()})
 }
 if(groups.size>1){
 const details=node(box,'details');node(details,'summary','Orte auf der Karte')
 const hint=node(details,'p','Punkt auswählen, um nach Kommune zu filtern.')
 const wrap=node(details,'div');wrap.style.overflow='auto'
 const map=node(wrap,'div');map.style.cssText='position:relative;min-width:720px;aspect-ratio:1.42;background:radial-gradient(#bedacf 1px,transparent 1px) 0 0/18px 18px,#edf6f1'
 for(const [c,items] of sorted){
 if(!geo094[c])continue
 const [lat,lon]=geo094[c],title=c+' · '+items.length
 const dot=action(map,items.length,()=>select(c));dot.title=title;dot.setAttribute('aria-label',title)
 dot.onfocus=dot.onmouseenter=()=>hint.textContent=title
 dot.style.cssText='position:absolute;transform:translate(-50%,-50%);border-radius:50%;padding:0;min-width:0;width:26px;height:26px;font-size:12px;color:white;background:#105d55;left:'+((lon-9.14)/.45*100)+'%;top:'+((48.77-lat)/.24*100)+'%'
 }
 const credit=node(details,'small','Treffer je Ort · ungefähre Koordinaten von ')
 node(credit,'a','GeoNames').href='https://www.geonames.org/'
 node(credit,'a',' (CC BY 4.0)').href='https://creativecommons.org/licenses/by/4.0/'
 }
 const table=node(box,'div');table.className='rrGrid'
 for(const h of ['Kommune','Treffer','PDFs','Zuletzt'])node(table,'strong',h)
 for(const [name,items] of sorted){
 const b=action(table,name,()=>select(name))
 b.style.background='linear-gradient(to right,#c7e9dd '+100*items.length/sorted[0][1].length+'%,transparent 0)'
 node(table,'b',items.length)
 node(table,'span',ft.pdfCount(items))
 const latest=items.map(r=>r[8]).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)).sort().pop()
 node(table,'span',latest?date(latest):'–')
 }
}

function render(){
const words=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
const plan=rrPlan(q.value)
let rows=data.filter(r=>{const [c,t,n,h,y,s,x,pdf,d]=r;return accepts(authorMap.get(r))&&
(t!=='Nur Tagesordnungstitel'||el('agenda').checked)&&(!city.value||city.value===c)&&
(!kind.value||(kind.value==='antrag'?/^(Fraktionsantrag|Haushaltsantrag|Änderungsantrag|Antrag )/.test(t):kind.value==='Fraktionsantrag'?t.startsWith(kind.value):t===kind.value))&&
ft.matches(r,rrMetadata(plan,q.value,[c,t,n,h,y,d?.split('-').reverse().join('.')].join(' ')))})
rows=analyze(rows)
const idle=!words.length&&!active&&!city.value&&!year.value&&!kind.value&&!filters.some(f=>f.value)
el('jump').hidden=el('count').hidden=idle
if(idle){
 el('count').textContent=''
 el('list').replaceChildren()
 el('more').hidden=true
 compareTopics(new Map(),[])
 return
}
const score=r=>words.filter(w=>r[3].toLowerCase().includes(w)).length
rows.sort((a,b)=>score(b)-score(a))
const groups=new Map()
for(const row of rows){
 if(!groups.has(row[0]))groups.set(row[0],[])
 groups.get(row[0]).push(row)
}
if(groups.size>1){
 const mix=[]
 for(let i=0;mix.length<rows.length;i++)for(const g of groups.values())if(g[i])mix.push(g[i])
 rows=mix
}
el('count').textContent=ft.waiting()&&!rows.length?'PDF-Ergebnis ausstehend oder nicht verfügbar':rows.length.toLocaleString('de-DE')+' Treffer in '+groups.size+(groups.size===1?' Kommune':' Kommunen')+ft.tally(rows)
compareTopics(groups,rows)
const list=el('list');list.replaceChildren()
if(!rows.length && city.value && year.value && !year.value.startsWith("d") && !data.some(r=>r[0]===city.value&&r[4]==year.value&&(el('agenda').checked||r[1]!=='Nur Tagesordnungstitel')))list.textContent='Keine Vorgänge in dieser Auswahl. Prüfe auch die reinen Tagesordnungstitel oder ein anderes Jahr.'
else if(!rows.length && ft.waiting())list.textContent=el('ftState').textContent
else if(!rows.length)list.textContent='Kein Treffer im Bestand. Versuche weniger Suchwörter oder setze die Filter zurück.'
limit=Math.max(limit,groups.size);el("more").hidden=rows.length<=limit
for(const dataRow of rows.slice(0,limit)){const [c,t,n,h,y,s,x,pdf,d]=dataRow
const card=document.createElement('article')
card.innerHTML='<div class=line><b></b><small></small></div><h2></h2><footer><a>PDF öffnen ↗</a><a>Ratsportal ↗</a></footer>'
const tag=card.querySelector('b');tag.textContent=c;if(c.startsWith('B'))tag.className='blue'
card.querySelector('small').textContent=(d?d.split('-').reverse().join('.'):y)+' · '+t+' · '+n
card.querySelector('h2').textContent=h
if(words.length){
let i=Math.max(0,x.toLowerCase().indexOf(words.find(w=>x.toLowerCase().includes(w))||'')-62)
const para=document.createElement('p');para.textContent=(i?'… ':'')+x.slice(i,i+220)+' …';if(el("where").value!=="meta"&&x&&words.some(w=>x.toLowerCase().includes(w)))card.lastChild.before(para)
const re=new RegExp(words.map(w=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'gi')
for(const node of card.querySelectorAll('h2,p')){
const str=node.textContent;node.replaceChildren();let j=0
for(const m of str.matchAll(re)){let mark=document.createElement('mark');mark.textContent=m[0];node.append(str.slice(j,m.index),mark);j=m.index+m[0].length}node.append(str.slice(j))
}}

card.querySelectorAll('a').forEach((a,i)=>{if(!i&&(!pdf||el("where").value==="meta")){a.remove();return}if(i)a.textContent=t==='Amtsblatt'?'Amtsblatt · S. '+s.split('#page=')[1]+' ↗':/[.]pdf$/i.test(s)?'Original-PDF ↗':t==='Sitzungsbericht'?'Zum Bericht ↗':c==='Leinfelden-Echterdingen'?'Zur Vorlage ↗':d?'Zur Sitzung ↗':'Zum Vorgang ↗';a.href=i?s:pdf;a.target='_blank';a.rel='noopener noreferrer'})
const tags=document.createElement('div');tags.className='tags'
for(const label of topics.get(dataRow))tags.append(button(label,()=>selectTopic(label)))
if(tags.childElementCount)card.lastChild.before(tags)
if(t!=='Amtsblatt')card.querySelector('h2').after(attribution(authorMap.get(dataRow)))
ft.decorate(card,dataRow);if(typeof rrResult==='function')rrResult(card,rrEvidence.get?.(dataRow));if(typeof rrMark==='function')rrMark(card.querySelector('footer')||card,rrRow(dataRow));list.append(card)
}}
function update(){limit=20;render()}
el('more').onclick=()=>{limit+=30;render()}
el('jump').onclick=()=>el('list').scrollIntoView({block:'start'})
q.oninput=ft.run;city.onchange=kind.onchange=year.onchange=el('agenda').onchange=update
el('reset').onclick=()=>{clearAuthors();mode=0;active='';radar.open=false;el("agenda").checked=false;year.value=city.value=kind.value=q.value='';ft.reset()}
document.querySelectorAll('header button').forEach(b=>b.onclick=()=>{active='';mode=0;radar.open=false;q.value=b.textContent;ft.run()})
render();ft.start()
;(()=>{
const years=index.comparison,[sizes,towns,terms]=stats
const f=el('from'),u=el('until'),filter=el('findTerm'),tabs=[...el('views').children]
let view=0,limit=10
function page(trend){
 el('extraPage').hidden=true;el('extraTab').setAttribute('aria-pressed',false)
 el('trends').hidden=!trend;el('searchPage').hidden=trend
 el('trendTab').setAttribute('aria-pressed',trend);el('searchTab').setAttribute('aria-pressed',!trend)
}
el('trendTab').onclick=()=>page(true);el('searchTab').onclick=()=>page(false)
el('extraTab').onclick=()=>{
 el('trends').hidden=el('searchPage').hidden=true
 el('extraPage').hidden=false
 for(const id of ['trendTab','searchTab','extraTab'])el(id).setAttribute('aria-pressed',id==='extraTab')
}
const kSelect=el('kSelect'),kRoot=el('kRoot'),kQ=el('extraQ')
let county=null,kTimer
const put=(p,t,v)=>{const a=document.createElement(t);if(v!=null)a.textContent=v;p.append(a);return a}
function kreisLink(p,u,t){
 const a=put(p,'a',t+' ↗')
 a.href='https://eslra-sitzungsdienst.komm.one/bi/'+u;a.target='_blank';a.rel='noopener noreferrer'
 return a
}
function showCounty(){
 const raw=kQ.value.trim(),filter=kSelect.value,plan=rrPlan(raw)
 if(!raw&&!filter){
  kRoot.textContent=''
  el('extraCount').textContent=''
  el('kBackup').hidden=el('kRegion').hidden=true
  return
 }
 const matches=t=>rrMetadata(plan,raw,t)
 let count=0,topics=0,meetings=0
 kRoot.replaceChildren()
 const fallback=!county?.sessions.some(s=>s.id.endsWith('=409')&&s.items.length)
 for(const [id,visible] of [['kBackup',fallback&&(!filter||filter==='Kreistag')],['kRegion',!filter||filter==='region']]){
  let n=0
  for(const li of el(id).querySelectorAll('li')){
   li.hidden=!visible||!matches(li.textContent);if(!li.hidden)n++
  }
  el(id).hidden=!n;count+=n
 }
 if(!county){el('extraCount').textContent=count+' Einträge';return}
 const hits=new Map()
 if(raw&&filter!=='region'&&plan.words.length&&plan.words.every(w=>w.length>=2&&!/\d/.test(w))){
  for(const [u,pages] of Object.entries(county.pages||{})){
   const groups=plan.sets.map(variants=>pages.flatMap((page,i)=>page.some(w=>variants.some(v=>w.includes(v)))?[i+1]:[]))
   if(groups.every(g=>g.length))hits.set(u,[...new Set(groups.flat())].sort((a,b)=>a-b))
  }
 }
 const unique=new Set()
 for(const s of county.sessions){
  if(filter&&!s.groups.includes(filter))continue
  const heading=s.title+' '+date(s.date)
  const all=!raw||matches(heading+' '+s.groups.join(' '))
  const docsFit=o=>Object.entries(o).some(([u,v])=>hits.has(u)||matches(v))
  const items=s.items.filter(i=>all||matches([i.top,i.title,...Object.values(i.vo)].join(' '))||docsFit(i.docs))
  if(!all&&!items.length&&!docsFit(s.docs))continue
  meetings++;topics+=items.length
  const box=put(kRoot,'details')
  box.open=!!raw||!!filter&&meetings===1
  put(box,'summary',date(s.date)+' · '+s.title+' · '+(items.length?items.length+' TOP':s.items.length?'Sitzungsdokument':'ohne Einzelpunkte'))
  kreisLink(box,s.id,'Zur Sitzung')
  if(!s.stamp)put(box,'small',' · Tagesordnung nicht eingelesen')
  else if(s.stamp!==county.date||s.groups.some(g=>county.failed.includes(g)))put(box,'small',' · Stand '+date(s.stamp))
  function docs(p,o){
   for(const [u,label] of Object.entries(o)){
    const row=put(p,'div'),pages=hits.get(u)
    kreisLink(row,u,label||'PDF')
    if(pages){
     unique.add(u);row.append(' · Fundstellen auf Seite ')
     const links=pages.length>8?put(row,'details'):row
     if(links!==row)put(links,'summary',pages.length+' Seiten')
     for(const n of pages)kreisLink(links,u+'#page='+n,String(n))
    }
   }
  }
  docs(box,s.docs)
  for(const i of items){
   const item=put(box,'div');item.className='kItem'
   put(item,'b',i.top+' · '+i.title)
   const names=identify(['Landkreis Esslingen','','',i.title]).names
   if(names.length)put(item,'div','Antragsteller laut Titel · '+names.join(', '))
   for(const [u,v] of Object.entries(i.vo))kreisLink(item,u,v)
   docs(item,i.docs)
  }
 }
 el('extraCount').textContent=meetings+(meetings===1?' Kreissitzung':' Kreissitzungen')+' · '+topics+(topics===1?' Einzelpunkt':' Einzelpunkte')+(count?' · '+count+' ergänzende Einträge':'')+(raw?' · '+unique.size+' Kreis-PDFs mit Fundstellen':'')
 if(!count&&!meetings)put(kRoot,'p','Keine Treffer im erfassten Bestand. Fehlende Unterlagen sind im Kreisportal möglicherweise verfügbar.')
}
kQ.oninput=()=>{clearTimeout(kTimer);kTimer=setTimeout(showCounty,240)}
kSelect.onchange=showCounty
el('kClear').onclick=()=>{kSelect.value=kQ.value='';showCounty()}
showCounty()
request('kreis.json').then(r=>r.json()).then(data=>{
 county=data
 const docs=new Set()
 for(const s of data.sessions)for(const item of [s,...s.items])for(const u of Object.keys(item.docs))docs.add(u)
 for(const [url,g] of Object.entries(data.lists)){
  const n=data.sessions.filter(s=>s.groups.includes(g)).length
  kSelect.add(new Option(g+' ('+n+')',g))
  const line=put(el('kLists'),'div')
  kreisLink(line,url,g)
  line.append(' · '+n+(data.failed.includes(g)?' · Abruf fehlgeschlagen':''))
 }
 el('kInfo').textContent='Kreis 2026 · '+data.sessions.length+' Termine · '+data.sessions.filter(s=>s.items.length).length+' mit Einzelpunkten · '+Object.keys(data.pages||{}).length+' von '+docs.size+' Dokumentlinks mit PDF-Suche. '+(data.failed.length?data.failed.length+' Listen nicht aktualisiert. ':'')+(data.stale?data.stale+' PDF-Indizes aus älterem Stand. ':'')+(data.pdfFailed?data.pdfFailed+' PDF-Abrufe offen. ':'')+(data.detailFailed?data.detailFailed+' Sitzungsdetails offen. ':'')+'Letzter Abrufversuch '+date(data.date)+'.'
 showCounty()
}).catch(()=>{el('kInfo').textContent='Kreisdaten fehlen. Die bisherige Auswahl bleibt verfügbar.'})

page(false)
years.forEach((y,i)=>{if(i<years.length-1)f.add(new Option(y,i));if(i)u.add(new Option(y,i))})
f.value=Math.max(0,years.length-3);u.value=years.length-1
el('sample').textContent=towns.join(', ')+'. Einträge je Jahr: '+years.map((y,i)=>y+' ('+fmt(sizes[i])+')').join(', ')+'.'
const percent=n=>n.toLocaleString('de-DE',{minimumFractionDigits:2,maximumFractionDigits:2})
function draw(){
 const a=+f.value,b=+u.value
 tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===view))
 const box=el('trendList');box.replaceChildren()
 const results=[]
 for(const [name,ids,n,c] of terms){
 if(!name.toLowerCase().includes(filter.value.trim().toLowerCase()))continue
 const delta=100*(n[b]/sizes[b]-n[a]/sizes[a]),spread=c[b]-c[a]
 const valid=[!n.slice(0,a+1).some(Boolean)&&c[b]>=2&&n[b]>=4,delta>=.1&&n[b]>=5&&c[b]>=2,delta<=-.1&&n[a]>=5&&c[a]>=2,spread>=3&&n[b]>=5][view]
 if(valid)results.push({name,ids,n,c,delta,spread,score:[c[b],delta,-delta,spread][view]})
 }
 results.sort((x,y)=>y.score-x.score||y.n[b]-x.n[b])
 el('explain').textContent=[
 'Seit 2022 bis einschließlich '+years[a]+' ohne Treffer. Im Jahr '+years[b]+' mindestens vier Erwähnungen in mindestens zwei Kommunen.',
 'Der Anteil an allen Einträgen steigt um mindestens 0,1 Prozentpunkte. Mindestens fünf Treffer in zwei oder mehr Kommunen im Endjahr.',
 'Der Anteil an allen Einträgen sinkt um mindestens 0,1 Prozentpunkte. Mindestens fünf Treffer in zwei oder mehr Kommunen im Ausgangsjahr.',
 'Im Endjahr mindestens drei Kommunen mehr als im Ausgangsjahr und mindestens fünf Treffer.'
 ][view]+' '+results.length+' Begriffe.'
 if(!results.length)box.textContent='Kein passender Trend. Ändere den Vergleich oder den Begriff.'
 el('nextTrends').hidden=limit>=results.length
 results.slice(0,limit).forEach(({name,ids,n,c,delta,spread})=>{
 const card=document.createElement('article')
 const intro=['Erstmals '+years[n.findIndex(Boolean)],'+'+percent(delta)+' Prozentpunkte',percent(delta)+' Prozentpunkte','+'+spread+' Kommunen'][view]
 card.innerHTML='<small>'+intro+'</small><h2></h2><p>'+years[a]+' → '+years[b]+' · '+c[a]+' → '+c[b]+' von '+towns.length+' Kommunen</p><p>Anteil der Einträge '+percent(n[a]*100/sizes[a])+' % → '+percent(n[b]*100/sizes[b])+' %</p><div class="bars"></div><details><summary></summary><div></div></details>'
 card.querySelector('h2').textContent=name
 for(const i of new Set([a,b])){
  if(n[i]<4)continue
  const byTown=new Map()
  for(const id of ids){
   const row=data[id]
   if(row[4]===years[i])byTown.set(row[0],(byTown.get(row[0])||0)+1)
  }
  for(const [town,count] of byTown)if(count>=0.6*n[i]){
   const note=document.createElement('p')
   note.className='rrFlag'
   note.textContent=years[i]+' · '+count+' von '+n[i]+' Treffern aus '+town+'. Nur eingeschränkt auf den Kreis übertragbar.'
   card.querySelector('.bars').before(note)
  }
 }
 const bars=card.querySelector('.bars'),detail=card.querySelector('details'),items=detail.lastChild
 function evidence(i){
  const found=ids.map(id=>data[id]).filter(r=>r[4]===years[i]).sort((l,r)=>l[0].localeCompare(r[0],'de'))
  detail.firstChild.textContent=years[i]+' · '+n[i]+' Treffer in '+c[i]+(c[i]===1?' Kommune':' Kommunen')+' · Quellen'
  items.replaceChildren()
  const counts=new Map()
  found.forEach(r=>counts.set(r[0],(counts.get(r[0])||0)+1))
  items.textContent=found.length?[...counts].map(([city,k])=>city+' ('+k+')').join(' · '):'Keine Titel mit diesem Begriff erfasst.'
  for(const trendRow of found){
   const [city,type,ref,title,y,url]=trendRow
   const link=document.createElement('a'),caption=document.createElement('small')
   caption.textContent=city+' · '+type+' · '+ref
   link.append(caption,title+' ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';items.append(link)
   if(typeof rrResult==='function')rrResult(items,rrEvidence.get?.(trendRow))
  }
  ;[...bars.children].forEach((btn,j)=>btn.setAttribute('aria-pressed',i===j))
 }
 years.forEach((y,i)=>{
  const btn=button('',()=>{evidence(i);detail.open=true})
  btn.innerHTML=n[i]+'<i style="height:'+Math.round(n[i]*48/Math.max(...n))+'px;background:'+(i===b?'#14736a':i===a?'#bd663c':'#94bcb3')+'"></i>'+y
  btn.setAttribute('aria-label',y+' – '+n[i]+' Treffer, '+c[i]+' Kommunen. Quellen anzeigen')
  bars.append(btn)
 })
 evidence(view===2?a:b)
 box.append(card)
 })
}
function refresh(){limit=10;draw()}
f.onchange=()=>{if(+f.value>=+u.value)u.value=+f.value+1;refresh()}
u.onchange=()=>{if(+f.value>=+u.value)f.value=+u.value-1;refresh()}
filter.oninput=refresh
tabs.forEach((btn,i)=>btn.onclick=()=>{view=i;refresh()})
el('nextTrends').onclick=()=>{limit+=10;draw()}
draw()
const params=new URLSearchParams(location.hash.slice(1))
if(params.has('q')){
 for(const f of shareFields){
 const v=params.get(f.id);if(v===null)continue
 if(f.type==='checkbox')f.checked=v==='1'
 else if(f===q||Array.from(f.options).some(o=>o.value===v))f.value=v.slice(0,500)
 }
 el('searchTab').click();comparison.open=true;ft.run()
}
})()

}
function factionRadar(data,authors,cities,years,snapshot){
 const allTowns=[...new Set([...cities,...Array.from(document.querySelectorAll('.dir strong'),el=>el.textContent.trim()).filter(x=>!x.startsWith('Landkreis'))])].sort((a,b)=>a.localeCompare(b,'de'))
 const bulletin=snapshot.pilot?.bulletins||{}
 const $=id=>document.getElementById(id)
 const tab=document.createElement('button')
 tab.id='frTab';tab.textContent='Fraktionsradar';tab.setAttribute('aria-pressed','false')
 $('extraTab').before(tab)
 const root=document.createElement('section')
 root.id='fr';root.hidden=true;$('extraPage').before(root)
 const palette={'Grüne':'#32833b','CDU':'#252829','SPD':'#df3838','FDP':'#ffda14','AfD':'#147bd1','Freie Wähler':'#ed8522','Die Linke':'#8949ad','Gemeinsam':'#0ca9a2','Nicht zugeordnet':'#959fa4'}
 let seats=''
 for(let i=0;i<3;i++){
  const n=7+4*i
  for(let j=0;j<n;j++){
   const a=.1+(Math.PI-.2)*j/(n-1),r=77+39*i
   const x=255+r*Math.cos(a)*1.3,y=171-r*Math.sin(a)
   seats+='<g transform="translate('+x+' '+y+') rotate('+(90-a*180/Math.PI)+')"><circle cy="-7" r="6" fill="#ffdb99"/><rect x="-11" y="1" width="22" height="11" rx="5" fill="#8ac4ae"/><rect x="-17" y="10" width="34" height="7" rx="2" fill="#e1ae6e"/></g>'
  }
 }
 root.innerHTML=`<style>
 #fr .panel{background:white;border:1px solid #dfe9e4;border-radius:17px;padding:clamp(14px,3vw,26px);margin:16px 0}
 #fr .filters{display:grid;grid-template-columns:2fr 1fr 1.5fr;gap:12px}
 #fr label{font-size:13px;font-weight:650}#fr select{width:100%;margin-top:5px;height:40px}
 #fr .split{display:grid;grid-template-columns:41% 1fr;align-items:center;gap:15px}
 #fr .ring{position:relative;width:min(94%,320px);margin:auto}
 #fr .ring svg{position:static;width:100%;display:block}
 #fr .ring path{cursor:pointer;stroke:white;stroke-width:1}
 #fr .ring path:hover,#fr .ring path:focus{opacity:.76;outline:none;stroke:#134e49;stroke-width:2}
 #fr .item{display:grid;grid-template-columns:14px 1fr 44px 68px;align-items:center;gap:6px;border:0;border-bottom:1px solid #edf1ed;border-radius:6px;width:100%;background:white;color:#193838;text-align:left;padding:9px 5px;font:inherit;font-size:15px}
 #fr .item:hover,#fr .item[aria-pressed=true]{background:#e3f2ea}
 #fr .dot{width:12px;height:12px;border-radius:50%;display:inline-block}
 #fr .num{text-align:right;font-variant-numeric:tabular-nums}
 #fr h2{font:normal 25px Georgia;margin:0 0 12px}
 #fr .note{font-size:14px;color:#395b57;line-height:1.55}
 #fr .track{height:8px;display:flex;border-radius:6px;overflow:hidden;background:#eee;margin:10px 0}
 #fr .yr{display:grid;grid-template-columns:50px 1fr 44px;align-items:center;gap:10px;padding:7px;width:100%;background:white;border:0;color:#164940;text-align:left}
 #fr .yr:hover,#fr .yr[aria-pressed=true]{background:#edf5ee}
 #fr .yr .track{height:14px;margin:0;background:#f0f3f1}
 #fr .entry{border-top:1px solid #dfe9e4;padding:15px 0}
 #fr a{color:#10665c;text-decoration:underline}
 #fr .entry a{display:inline-block;margin:5px 16px 0 0;font-size:14px}
 #fr .caption{width:58%}
 @media(max-width:720px){#fr .split,#fr .filters{grid-template-columns:1fr}#fr .caption{width:100%}#fr .item{font-size:14px}#fr .ring{width:235px}}
 </style>
 <div class="intro"><svg class="towns" viewBox="0 0 500 170" role="img" aria-label="Sitzplätze im Gemeinderat"><ellipse cx="255" cy="174" rx="244" ry="172" fill="#1e665c"/>${seats}<path d="M197 170V145Q255 113 313 145V170" fill="#f3cb85"/><path d="M209 170V152Q255 127 301 152V170" fill="#31786a"/></svg>
 <div class="caption"><small>FRAKTIONSRADAR</small><h1>Wer stellt Anträge?</h1>Fraktionen und Gruppen im Gemeinderat</div></div>
 <div class="note" style="margin-bottom:12px">Alle 44 Kommunen · Die Datenabdeckung variiert. Fehlende Treffer sagen nichts über die politische Aktivität aus.</div><div class="filters"><label>Kommune<select id="frCity"></select></label><label>Vorlagenjahr<select id="frYear"><option value="">Alle Jahre</option></select></label><label>Antragsart<select id="frKind"><option value="">Alle Anträge</option><option>Haushaltsanträge</option><option>Sachanträge</option></select></label></div>
 <div id="frPilot" hidden style="background:#e2f1e9;padding:16px;border-radius:14px;margin-top:14px"><label><input id="frSource" type="checkbox" checked style="width:auto;accent-color:#10665c"> Geprüfte PDF- und Amtsblattanträge einbeziehen</label>
 <div id="frNote" class="note"></div><div id="frQueue" class="note"></div></div>
 <div class="panel"><div id="frTitle" class="note" aria-live="polite"></div><div class="split"><div class="ring" id="frRing"></div><div id="frLegend"></div></div>
 <div id="frRate"></div><details class="note"><summary>Welche Anträge zählen?</summary>
 <p>Geprüfte Sammelvorlagen und ausdrücklich benannte Haushaltsanträge aus Amtsblättern ergänzen die Metadaten. Allgemeine Tagesordnungspunkte, Prüfhinweise und unsichere Zuordnungen zählen nicht als Fraktionsantrag. Die PDF-Kurztitel sind redaktionell gekürzt. Nummerierte Teilanträge zählen separat, Verwaltungsantworten und reine Anregungen nicht. Prüfbitten in förmlichen Anträgen sind teilweise markiert. Offene Hinweise werden nicht zugerechnet. Maßgeblich ist das Vorlagenjahr.</p><p>Die Auswertung schätzt die Zahl der Anträge anhand der Dokumenttypen und Titel im RatsRadar. Auch reine Tagesordnungstitel mit Antragshinweis zählen. Anfragen, erkennbar reine Antworten, Sammelvorgänge, Verwaltung und Jugendgemeinderat bleiben außen vor. Sachanträge umfassen hier alle übrigen Anträge ohne erkennbaren Haushaltsbezug.</p>
 <p>Ohne Esslinger Aktenzeichen werden gleiche Titel im selben Ort und Jahr zusammengefasst. In Esslingen werden auch HA- und HH-Nummern samt Ergänzungen abgeglichen. FA-Vorlagen werden bei eindeutigem Titelabgleich mit AT-Anträgen im selben Jahr zusammengeführt. Gemeinsame Anträge zählen einmal. Fraktionsgemeinschaften wie FDP/Volt behalten ihren Namen. Fehlende oder widersprüchliche Angaben bleiben grau. Die Quote umfasst auch abgeleitete Zuordnungen.</p>
 <p>Die Quellen sind lückenhaft. Verschiedene Titel können zum selben Antrag gehören, gleiche Titel zu verschiedenen Anträgen. Jahreswerte beziehen sich auf das erfasste Jahr. Unterschiede belegen keine höhere oder niedrigere politische Aktivität.</p></details></div>
 <div class="panel"><h2>Jahresvergleich</h2><p class="note" id="frCompare"></p><div id="frYears"></div></div>
 <div class="panel" id="frList" hidden><div class="line"><h2 id="frHeading" tabindex="-1"></h2><button id="frAll">Alle anzeigen</button></div><div id="frRows"></div></div>`
 const city=$('frCity'),year=$('frYear'),kind=$('frKind')
 for(const c of allTowns)city.add(new Option(c+(cities.includes(c)?'':' · ohne Daten'),c))
 if(cities.includes('Esslingen am Neckar'))city.value='Esslingen am Neckar'
 for(const y of [...years].reverse())year.add(new Option(y,y))
 year.value=years.at(-1)
 const grouped=new Map()
 for(const r of data){
  const [c,t,n,h,y]=r,a=authors.get(r)
  if(t==='Amtsblatt'||!a.related||a.multi||a.names.some(x=>['Verwaltung','Jugendgemeinderat'].includes(x))||/^(Anfrage|Stellungnahme|Sitzungsbericht)$/.test(t)||/^(Stellungnahme|Antwort|Beantwortung|Verweis des Antrags)\b/i.test(h))continue
  const id=c==='Esslingen am Neckar'&&n.match(/^([A-ZÄ]+)\/(\d+)\/(\d{4})\b/)
  const key=JSON.stringify([c,y,id?[id[1]==='HA'?'HH':id[1],+id[2],id[3]]:h.toLowerCase().replace(/[^a-zäöüß0-9]/g,'')])
  if(!grouped.has(key))grouped.set(key,[])
  grouped.get(key).push(r)
 }
 const norm=h=>h.toLowerCase().replace(/[^a-zäöüß0-9]/g,'')
 const list=[...grouped.entries()].filter(([,g])=>g[0][0]==='Esslingen am Neckar')
 const originals=list.filter(([,g])=>/^AT\//.test(g[0][2]))
 const consumed=new Set()
 for(const [key,g] of list){
  const r=g[0]
  if(!/^FA\//.test(r[2]))continue
  const hits=originals.filter(([,base])=>{
   const title=norm(base[0][3])
   return r[4]===base[0][4]&&title.length>=16&&g.some(v=>norm(v[3]).includes(title))
  })
  if(hits.length!==1||consumed.has(hits[0][0]))continue
  const [k,base]=hits[0]
  consumed.add(k);base.push(...g);grouped.delete(key)
 }
 const unknown='Nicht zugeordnet'
 const items=[...grouped.values()].map(rows=>{
  const r=rows[0],aa=rows.map(x=>authors.get(x))
  const names=aa.some(a=>a.joint)?new Set(['Gemeinsam']):new Set(aa.flatMap(a=>a.names))
  const name=names.size===1?[...names][0]:unknown
  const budget=rows.some(x=>/haushalts?antr|haushaltsplan|zum haushalt|hh[ -]*antrag|^H[HA]\//i.test(x.slice(1,4).join(' '))||/^H[HA]\//.test(x[2]))
  return {rows,c:r[0],y:r[4],name,kind:budget?'Haushaltsanträge':'Sachanträge',derived:name!==unknown&&aa.some(a=>a.ref),joint:name==='Gemeinsam'}
 })
 const citiesWithPDF=allTowns
 const initial=items.slice()
 const panel=$('frPilot'), control=$('frSource')
 const pilot=new Map()
 let loaded=false
 const review=[]
 function importSource(source){
  const {city:c,year:y,url,rows}=source
  if(!citiesWithPDF.includes(c)||!safeLink(url)||!cities.includes(c)||pilot.has(c)||y!==2026)return
  const motions=new Map()
  for(const [party,no,page,title] of rows){
   const joint=party==='Gemeinsam'||c==='Filderstadt'&&['1','2'].includes(no)&&['CDU','Freie Wähler'].includes(party)
   const key=(joint?'Gemeinsam':party)+'|'+no
   const ref=[c,'Haushaltsantrag',party+(c==='Wernau (Neckar)'?' · Position ':' · Nr. ')+no+' · PDF S. '+page,title,y,url.split('#')[0]+'#page='+page]
   if(motions.has(key)){
    if(joint)motions.get(key).rows.push(ref)
    continue
   }
   const name=joint?'Gemeinsam':party
   const check=(c==='Aichwald'&&['2.2','2.4','4.2'].includes(no))||
    (c==='Frickenhausen'&&['4','5'].includes(no))||
    (c==='Plochingen'&&((party==='CDU-Wahlgemeinschaft'&&no==='6')||(party==='OGL'&&no==='5')))||
    (c==='Filderstadt'&&party==='FDP'&&['1','2','3'].includes(no))
   motions.set(key,{name,c,y,kind:'Haushaltsanträge',rows:[ref],joint,pdf:true,no,check,
    filed:source.filed,budget:source.budget,parties:joint&&c==='Filderstadt'?'Freie Wähler, CDU und FDP':party})
  }
  pilot.set(c,{source,motions:[...motions.values()]})
 }
 function combine(){
  items.splice(0,items.length,...initial)
  if(!control.checked)return
  for(const {motions} of pilot.values())for(const x of motions){
   const title=norm(x.rows[0][3])
   const match=initial.filter(v=>v.c===x.c&&v.y===x.y&&(v.name===x.name||x.c==='Wernau (Neckar)'&&x.name==='Junge Bürger')&&v.kind===x.kind&&v.rows.some(r=>
    (x.c==='Wernau (Neckar)'&&x.name==='Junge Bürger'&&((x.no==='1'&&/digitale bürger.*information/i.test(r[3]))||(x.no==='4'&&/aufwertung des quadriumsplatzes/i.test(r[3]))))||
    (title.length>=18&&norm(r[3]).includes(title))||
    (x.c==='Frickenhausen'&&x.no==='4'&&/personalkosten strategisch/i.test(r[3]))))
   if(match.length===1&&items.includes(match[0])){
    items.splice(items.indexOf(match[0]),1,{...x,merged:true,rows:x.rows.concat(match[0].rows)})
   }else items.push(x)
  }
 }
 control.onchange=()=>{combine();render()}
 async function loadPilot(){
  try{
   const status=snapshot
   for(const [c,name,no,page,title,url] of bulletin.motions||[]){
    if(!safeLink(url)||!cities.includes(c))continue
    if(!pilot.has(c))pilot.set(c,{source:{rows:[]},motions:[]})
    const row=[c,'Amtsblatt',name+' · Haushaltsantrag '+no+' · S. '+page,title,2026,url+'#page='+page]
    pilot.get(c).source.rows.push(row)
    pilot.get(c).motions.push({c,y:2026,name,no,rows:[row],kind:'Haushaltsanträge',pdf:true,press:true,budget:'2026',parties:name})
   }
   for(const source of status.pilot?.sources||[])importSource(source)
   for(const candidate of status.pilot?.review||[])if(safeLink(candidate.url))review.push(candidate)
  }catch{console.warn('Pilotdaten fehlen')}
  loaded=true;combine();if(!root.hidden)render()
 }
 loadPilot()
 function showPilot(){
  const c=city.value,entry=pilot.get(c)
  panel.hidden=!citiesWithPDF.includes(c)
  if(panel.hidden)return
  const note=$('frNote')
  control.disabled=!entry
  note.textContent=!loaded?'Quellen werden geprüft …':!cities.includes(c)?'Für diese Kommune sind bisher keine durchsuchbaren Daten verfügbar.':!entry?'Keine geprüfte Sammelvorlage im Index. Nur die Metadaten werden gezählt.':!control.checked?'Nur Metadaten. Die PDF-Positionen sind ausgeblendet.':
    (year.value&&year.value!=='2026')||kind.value==='Sachanträge'?'Die geprüften Zusatzquellen betreffen Haushaltsanträge mit Vorlagenjahr 2026.':
    entry.source.rows.length+' Quellenpositionen · '+entry.motions.length+' nach Zusammenführung · '+current.filter(x=>x.merged).length+' davon auch im bisherigen Radar. '+({
     'Reichenbach a.d.F.':'Ausdrücklich benannte Haushaltsanträge aus dem Reichenbacher Anzeiger. Die Nummer bezeichnet das Haushaltsjahr.',
     'Nürtingen':'Teilauswertung des Bauausschussprotokolls vom 03.02.2026. Jugendrat und Ortschaft sind ausgeschlossen.',
     'Wernau (Neckar)':'Haushaltsanträge 2026. Die Positionsnummerierung innerhalb der Gruppen dient der Orientierung.',
     'Denkendorf':'Nur der ausdrücklich als Beschlussantrag gekennzeichnete Punkt 6 zählt. Die übrigen acht Positionen enthalten Anregungen und Prüfaufträge.',
     'Weilheim a. d. Teck':'Drei ausdrücklich formulierte Anträge aus 19 gemischten Positionen. Weitere Aufträge und Anregungen sind nicht eingerechnet.',
     'Filderstadt':'Eingebracht im Dezember 2025 zum Doppelhaushalt 2026/27. Zwei gemeinsame Anträge zählen je einmal. SPD-Unterpunkte werden einzeln gezählt.',
     'Frickenhausen':'Vorlage vom 19.05.2026. Das Einbringungsjahr ist offen. Thematisch gleiche Anträge verschiedener Gruppen bleiben separat.',
     'Aichwald':'Einbringung am 26.01.2026. Die Vorlage 2026/59 GR enthält Anträge aller vier Fraktionen.',
     'Plochingen':'Doppelhaushalt 2026/27. OGL 2a und 2b zählen separat. Das Einbringungsjahr ist offen.'
    })[c]
  const queue=$('frQueue');queue.replaceChildren()
  const coverage=document.createElement('div')
  const count=snapshot.cities?.[c]?.docs||0
  coverage.textContent='2026 · '+count+' indexierte Rats-PDFs · '+(bulletin.rows||[]).filter(x=>x[0]===c).length+' Amtsblatteinträge'
  queue.append(coverage)
  if(!cities.includes(c)){
   const portal=Array.from(document.querySelectorAll('.dir')).find(v=>v.querySelector('strong')?.textContent===c)?.querySelector('a')
   if(portal){const a=portal.cloneNode(true);a.textContent='Öffentliches Ratsportal öffnen ↗';queue.append(a)}
  }
  if(bulletin.report?.[c]){
    const b=document.createElement('button');b.textContent='Amtsblatt-Einträge ansehen'
    b.onclick=()=>{$('searchTab').click();$('reset').click();$('city').value=c;$('kind').value='Amtsblatt';$('kind').dispatchEvent(new Event('change',{bubbles:true}));$('kind').dispatchEvent(new Event('input',{bubbles:true}))}
    queue.append(b)
  }
  const hints=data.filter(r=>r[0]===c&&r[4]===2026&&r[1]!=='Amtsblatt'&&/anträge (der|zum|von)|haushaltsanträge|anträge und anregungen|fraktionsanträge/i.test(r[3]))
  if(hints.length){
   const links=new Map(hints.map(r=>[r[5],r[3]])),details=document.createElement('details'),head=document.createElement('summary')
   head.textContent=links.size+' mögliche Sammelvorgänge aus dem RIS · Quellen prüfen'
   details.append(head)
   for(const [url,label] of links){const a=document.createElement('a');a.textContent=label+' ↗';a.href=url;a.rel='noreferrer';a.target='_blank';a.style.display='block';details.append(a)}
   queue.append(details)
  }
  const pending=review.filter(x=>x.city===c)
  if(pending.length){
   const details=document.createElement('details'),summary=document.createElement('summary')
   summary.textContent=pending.length+' weitere PDF-Hinweise zur Prüfung · nicht mitgezählt';details.append(summary)
   pending.forEach((v,i)=>{const a=document.createElement('a');a.textContent='PDF '+(i+1)+' · '+v.markers.length+' mögliche Positionen ↗';a.href=v.url;a.target='_blank';a.rel='noreferrer';details.append(a)
    const list=document.createElement('div')
    for(const [party,num,page] of v.markers){
     const link=document.createElement('a')
     link.textContent=party+' '+num+' · S. '+page+' ↗'
     link.style.cssText='display:inline-block;margin:4px 12px 4px 0;font-size:13px'
     link.href=v.url.split('#')[0]+'#page='+page;link.target='_blank';link.rel='noreferrer';list.append(link)
    }
    details.append(list)
   })
   queue.append(details)
  }
 }
 const color=n=>palette[n]||({'CDU/UB':'#252829','FWV':'#ed8522','mfR':'#a45a39','UWV':'#9764a0','NT14':'#ab6544','NL/Grüne':'#32833b'}[n])||({'CDU-Wahlgemeinschaft':palette.CDU,'ULP':'#6b5244','OGL':'#a47855','Bürgerliste Plochingen':'#bc916c'}[n])||(/^FDP\//.test(n)?palette.FDP:/Grüne/.test(n)?palette.Grüne:/^Die Linke/.test(n)?palette['Die Linke']:/^(FWV?|Freie Wähler)/.test(n)?palette['Freie Wähler']:'#956440')
 const pct=(v,n)=>(100*v/n).toLocaleString('de-DE',{maximumFractionDigits:1})+' %'
 const parts=rows=>{
  const m=new Map()
  for(const x of rows)m.set(x.name,(m.get(x.name)||0)+1)
  return [...m].sort(([a,x],[b,y])=>y-x||a.localeCompare(b,'de'))
 }
 let active='',current=[]
 function detail(name){
  active=name
  const list=current.filter(x=>!name||x.name===name)
  $('frList').hidden=false;$('frAll').hidden=!name
  $('frHeading').textContent=(name||'Alle Anträge')+' · '+list.length
  const box=$('frRows');box.replaceChildren()
  for(const x of list){
   const card=document.createElement('div');card.className='entry' 
   const info=document.createElement('small')
   info.textContent=[x.y,x.name,x.kind,x.derived?'abgeleitet':x.joint?'gemeinsamer Antrag':x.name===unknown?'Zuordnung offen':'Titel oder Dokumenttyp'].join(' · ')
   const title=document.createElement('div');title.textContent=x.rows[0][3]
   card.append(info,title)
   if(x.pdf){
    info.textContent=x.parties+(x.press?' · Amtsblatt · ':' · PDF-Zuordnung · ')+(x.joint?'gemeinsam · ':'')+(x.merged?'mit Einzeleintrag abgeglichen · ':'')+(x.check?'Prüfbitte im Antrag':'Haushaltsantrag')
    const dates=document.createElement('div');dates.className='note'
    dates.textContent='Einbringung '+(x.filed||'offen')+' · Haushalt '+x.budget+' · Vorlage '+x.y
    card.append(dates)
   }
   for(const r of x.rows){
    const link=document.createElement('a');link.textContent=(r[2]||r[1])+' ↗';link.title=r[3];link.href=r[5];link.target='_blank';link.rel='noopener noreferrer';card.append(link)
    if(typeof rrResult==='function')rrResult(card,rrEvidence.get?.(r))
   }
   box.append(card)
  }
  for(const b of $('frLegend').children)b.setAttribute('aria-pressed',b.dataset.name===name)
  compare();$('frHeading').focus()
 }
 function filtered(){return items.filter(x=>x.c===city.value&&(!kind.value||x.kind===kind.value))}
 function compare(){
  const groups=years.map(y=>filtered().filter(x=>x.y===y&&(!active||x.name===active)))
  const max=Math.max(1,...groups.map(g=>g.length))
  $('frCompare').textContent=(active||kind.value||'Alle Anträge')+' · Jahr auswählen, um die Verteilung zu sehen. Ein Strich bedeutet keine erfassten Treffer.'
  const box=$('frYears');box.replaceChildren()
  groups.forEach((g,i)=>{
   const b=document.createElement('button');b.className='yr';b.setAttribute('aria-pressed',String(years[i])===year.value)
   b.innerHTML='<b>'+years[i]+'</b><span class="track"></span><b class="num">'+(g.length||'–')+'</b>'
   for(const [name,n] of parts(g)){
    const bar=document.createElement('span');bar.style.cssText='background:'+color(name)+';width:'+100*n/max+'%';bar.title=name+' · '+n;b.children[1].append(bar)
   }
   b.onclick=()=>{year.value=years[i];render();$('frTitle').scrollIntoView({block:'center'})}
   box.append(b)
  })
 }
 function render(){
  active='';$('frList').hidden=true
  current=filtered().filter(x=>!year.value||x.y===+year.value).sort((a,b)=>b.y-a.y)
  showPilot()
  const n=current.length,legend=$('frLegend'),ring=$('frRing'),rate=$('frRate')
  const known=current.filter(x=>x.name!==unknown).length
  legend.replaceChildren();ring.replaceChildren();rate.replaceChildren()
  $('frTitle').textContent=city.value+' · '+(year.value||years[0]+'–'+years.at(-1))+' · '+(n?'Segment oder Zeile für die Anträge auswählen.':'Keine passenden Anträge im Datenbestand. Das bedeutet nicht, dass keine gestellt wurden.')
  compare()
  if(!n)return
  ring.innerHTML='<svg viewBox="0 0 240 240" role="group" aria-label="Anteile der erfassten Anträge"><text x="120" y="122" font-family="Georgia" font-size="38" fill="#104c49" text-anchor="middle">'+n+'</text><text x="120" y="142" text-anchor="middle" fill="#41665f" font-size="13">'+(current.some(x=>x.pdf)?'Positionen':n===1?'Antrag':'Anträge')+'</text></svg>'
  const pos=(r,a)=>[120+r*Math.sin(a),120-r*Math.cos(a)].join(' ')
  let offset=0
  for(const [name,v] of parts(current)){
   const a=offset*2*Math.PI/n,b=(offset+v)*2*Math.PI/n-(v===n ? .00001 : 0),large=v>n/2?1:0
   const path=document.createElementNS('http://www.w3.org/2000/svg','path')
   path.setAttribute('d','M'+pos(109,a)+' A109 109 0 '+large+' 1 '+pos(109,b)+' L'+pos(72,b)+' A72 72 0 '+large+' 0 '+pos(72,a)+'Z')
   offset+=v;path.setAttribute('fill',color(name));path.setAttribute('role','button');path.setAttribute('tabindex','0')
   const title=document.createElementNS(path.namespaceURI,'title')
   title.textContent=name+' · '+v+' · '+pct(v,n);path.setAttribute('aria-label',title.textContent);path.append(title)
   path.onclick=()=>detail(name)
   path.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();detail(name)}}
   ring.firstChild.append(path)
   const btn=document.createElement('button');btn.className='item';btn.dataset.name=name
   btn.innerHTML='<i class="dot"></i><span></span><b class="num">'+v+'</b><span class="num">'+pct(v,n)+'</span>'
   btn.children[0].style.background=color(name);btn.children[1].textContent=name;btn.onclick=()=>detail(name);legend.append(btn)
  }
  rate.innerHTML='<b>Zuordnungsquote · '+pct(known,n)+'</b><div class="track"><span style="background:#177769;width:'+known*100/n+'%"></span></div><p class="note">'+known+' von '+n+' einer Gruppe oder einem gemeinsamen Antrag zugeordnet · davon '+current.filter(x=>x.derived).length+' über Verknüpfungen abgeleitet · '+(n-known)+' offen</p><button>Alle Anträge ansehen</button>'
  rate.lastChild.onclick=()=>detail('')
 }
 $('frAll').onclick=()=>detail('')
 for(const f of [city,year,kind])f.onchange=render
 tab.onclick=()=>{
  for(const id of ['trends','searchPage','extraPage'])$(id).hidden=true
  for(const b of $('tabs').children)b.setAttribute('aria-pressed',b===tab)
  root.hidden=false;render()
 }
 for(const id of ['trendTab','searchTab','extraTab'])$(id).addEventListener('click',()=>{root.hidden=true;tab.setAttribute('aria-pressed','false')})
}
