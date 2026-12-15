function init(data,index,stats,subjects){
const el=id=>document.getElementById(id), q=el('q'),city=el('city'),kind=el('kind'),year=el('year')
const rules=[["Haushalt", "haushalt(s| |$|[-/])|etatentwurf"], ["Bebauungspläne", "bebauungsplan|bebauungspläne|b-plan"], ["Kinderbetreuung", "kindertages|kindergarten|kindergärten|kita|krippenpl|kinderbetreuung|kindertagheim"], ["Schulen", "schule|schulbau|schulstandort|schulzentrum|schulweg|schulhof|schulsanierung|gymnasium|gymnasien"], ["Ganztag", "ganztag|schulkindbetreuung|kernzeitbetreuung"], ["Feuerwehr", "feuerwehr|löschfahrzeug|drehleiter|löschgruppen"], ["Wasserversorgung", "wasserversorgung|trinkwasser|wasserleitung|wasserwerk|wasserpreis"], ["Abwasser", "abwasser|kanalisation|kanalsanierung|kläranlage|klärwerk|entwässerung"], ["Hochwasserschutz", "hochwasser|starkregen|überflutung"], ["Klimaschutz", "klimaschutz|klimaneutral|klimaanpassung|klimafolgen"], ["Wärmeversorgung", "wärmeplan|wärmenetz|nahwärme|fernwärme|wärmeversorgung"], ["Photovoltaik", "photovoltaik|fotovoltaik|solarstrom|solaranlage|pv[- ]?anlage|balkonkraftwerk"], ["Windenergie", "windenergie|windkraft|windrad|windräder"], ["Radverkehr", "radweg|radwege|radverkehr|fahrrad|radschnell|radstreifen"], ["Fußverkehr", "fußverkehr|gehweg|fußgänger|zebrastreifen"], ["Bus & Bahn", "öpnv|buslinie|bushaltestell|busverkehr|s-bahn|bahnverkehr|nahverkehr|stadtbahn|bahnhof"], ["Straßenbau", "straßenbau|straßensanierung|straßenbelag|fahrbahn|ausbau der .*straße|sanierung .*straße"], ["Parken", "parkraum|parkplatz|parkplätze|parkhaus|parkgebühr|stellplatz|stellplätze|parkierung"], ["Verkehrssicherheit", "tempo ?30|verkehrssicher|verkehrsberuhig|geschwindigkeits|schulweg"], ["Wohnen", "wohnung|wohnraum|wohnbau|wohnen|mietspiegel|wohngebiet"], ["Gewerbe", "gewerbegebiet|gewerbefläche|wirtschaftsförderung|gewerbepark"], ["Grundsteuer", "grundsteuer"], ["Gewerbesteuer", "gewerbesteuer"], ["Digitalisierung", "digitalis|onlinezugang|e-government|digitale[nrs]? (verwaltung|infrastruktur|schule)"], ["Glasfaser", "breitband|glasfaser"], ["Sportstätten", "sporthalle|turnhalle|sportplatz|sportanlage|sportstätte|stadion|sportzentrum"], ["Bäder", "freibad|hallenbad|schwimmbad|bäderbetrieb"], ["Spielplätze", "spielplatz|spielplätze|spielraum"], ["Jugend", "jugend|jugendhaus"], ["Senioren", "senior|altenpflege|pflegeheim|altenhilfe"], ["Gesundheit", "gesundheit|klinikum|krankenhaus|arztpraxis|ärztehaus|ärztlich"], ["Büchereien", "bücherei|bibliothek"], ["Kultur", "kultur|theater|museum|musikschule|museen"], ["Ehrenamt", "ehrenamt|bürgerschaftliches engagement|vereinsförderung"], ["Beteiligung", "bürgerbeteiligung|einwohnerbeteiligung|bürgerentscheid|bürgerbegehren|beteiligung der bürger"], ["Integration", "geflüchtet|flüchtling|asyl|integration|anschlussunterbringung"], ["Wald", "forst|gemeindewald|stadtwald|waldbewirtschaftung"], ["Friedhöfe", "friedhof|friedhöfe|bestattung|grabfeld"], ["Abfall", "abfall|müll|wertstoff"], ["Barrierefreiheit", "barrierefrei|barrierearm"], ["Stadtentwicklung", "stadtentwicklung|gemeindeentwicklung|stadtplanung|ortsmitte|innenstadt|städtebau"], ["Flächennutzung", "flächennutzungsplan"], ["Bauanträge", "bauantrag|bauanträge|bauvoranfrage|baugenehmigung|baugesuch"], ["Rathaus", "rathaus|rathäuser"], ["Spenden", "spenden|zuwendungen|sponsoring"], ["Jahresabschluss", "jahresabschluss|jahresergebnis|jahresrechnung|jahresabschlüsse"], ["Wirtschaftsplan", "wirtschaftsplan|wirtschaftspläne"], ["Gebühren", "gebühr|entgeltordnung"], ["Wahlen", "kommunalwahl|bundestagswahl|landtagswahl|bürgermeisterwahl|gemeinderatswahl|europawahl"]].map(([label,pattern])=>[label,new RegExp(pattern,'iu')])
const topics=new Map(data.map((r,i)=>[r,rules.filter(([,re])=>re.test(subjects[i]??r[3])).map(([label])=>label)]))
const fmt=n=>n.toLocaleString('de-DE'),years=index.years;
 const de=n=>n.toLocaleString('de-DE'),date=d=>d.split('-').reverse().join('.');
 const standard=data.filter(r=>r[1]!=='Nur Tagesordnungstitel');
 const totals=new Map();
 for(const r of standard){
  if(!totals.has(r[0]))totals.set(r[0],years.map(()=>0))
  totals.get(r[0])[years.indexOf(r[4])]++
 }
 const range=years[0]+'–'+years.at(-1),ordered=[...totals.keys()].sort((a,b)=>a.localeCompare(b,'de'));
 document.querySelector('nav small').textContent='Version 0.8.1 · Intern · Datenstand '+date(index.date);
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
  if(!meta)continue;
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
 b.style.fontSize='clamp(15px,'+(2.1+4.9*Math.sqrt(t.metric/top[0].metric))+'vw,'+(15+30*Math.sqrt(t.metric/top[0].metric))+'px)'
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
function render(){
const words=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean)
let rows=data.filter(r=>{const [c,t,n,h,y,s,x,pdf,d]=r;return accepts(authorMap.get(r))&&
(t!=='Nur Tagesordnungstitel'||el('agenda').checked)&&(!city.value||city.value===c)&&
(!kind.value||(kind.value==='antrag'?/^(Fraktionsantrag|Haushaltsantrag|Änderungsantrag|Antrag )/.test(t):kind.value==='Fraktionsantrag'?t.startsWith(kind.value):t===kind.value))&&
ft.matches(r,words.every(w=>[c,t,n,h,y,d?.split('-').reverse().join('.')].join(' ').toLowerCase().includes(w)))})
rows=analyze(rows)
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
el('count').textContent=rows.length.toLocaleString('de-DE')+' Treffer in '+groups.size+(groups.size===1?' Kommune':' Kommunen')+ft.tally(rows)
const summary=el('summary')
summary.replaceChildren()
for(const [name,items] of [...groups].sort((a,b)=>b[1].length-a[1].length)){
 const btn=document.createElement('button')
 btn.textContent=name+' · '+items.length
 btn.onclick=()=>{city.value=name;el('spread').open=false;update()}
 summary.append(btn)
}
el('spread').hidden=groups.size<2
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

card.querySelectorAll('a').forEach((a,i)=>{if(!i&&(!pdf||el("where").value==="meta")){a.remove();return}if(i)a.textContent=/[.]pdf$/i.test(s)?'Original-PDF ↗':t==='Sitzungsbericht'?'Zum Bericht ↗':c==='Leinfelden-Echterdingen'?'Zur Vorlage ↗':d?'Zur Sitzung ↗':'Zum Vorgang ↗';a.href=i?s:pdf;a.target='_blank';a.rel='noopener noreferrer'})
const tags=document.createElement('div');tags.className='tags'
for(const label of topics.get(dataRow))tags.append(button(label,()=>selectTopic(label)))
if(tags.childElementCount)card.lastChild.before(tags)
card.querySelector('h2').after(attribution(authorMap.get(dataRow)))
ft.decorate(card,dataRow);list.append(card)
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
el('extraQ').oninput=()=>{
 const q=el('extraQ').value.toLowerCase().trim().split(/\s+/)
 let n=0
 for(const li of el('extraPage').querySelectorAll('li')){
 li.hidden=!q.every(t=>li.textContent.toLowerCase().includes(t))
 if(!li.hidden)n++
 }
 el('extraCount').textContent=n+' von 15 Einträgen'
}
el('extraQ').oninput()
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
 const bars=card.querySelector('.bars'),detail=card.querySelector('details'),items=detail.lastChild
 function evidence(i){
  const found=ids.map(id=>data[id]).filter(r=>r[4]===years[i]).sort((l,r)=>l[0].localeCompare(r[0],'de'))
  detail.firstChild.textContent=years[i]+' · '+n[i]+' Treffer in '+c[i]+(c[i]===1?' Kommune':' Kommunen')+' · Quellen'
  items.replaceChildren()
  const counts=new Map()
  found.forEach(r=>counts.set(r[0],(counts.get(r[0])||0)+1))
  items.textContent=found.length?[...counts].map(([city,k])=>city+' ('+k+')').join(' · '):'Keine Titel mit diesem Begriff erfasst.'
  for(const [city,type,ref,title,y,url] of found){
   const link=document.createElement('a'),caption=document.createElement('small')
   caption.textContent=city+' · '+type+' · '+ref
   link.append(caption,title+' ↗');link.href=url;link.target='_blank';link.rel='noopener noreferrer';items.append(link)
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
})()

}