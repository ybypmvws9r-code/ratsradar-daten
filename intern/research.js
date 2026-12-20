// The three levels retain independent source identities and evidence.
function rrResearch({meetings,county,budgets,labels,ask}){
 const el=id=>document.getElementById(id)
 const page=el('searchPage'),input=el('q'),hero=page.querySelector('header')
 const top=document.createElement('section')
 top.id='rrResearch'
 el('rrNavigation').after(top)
 top.append(hero)
 const trendIntro=el('trends').querySelector('.intro')
 trendIntro.hidden=true
 const inventory=hero.querySelector('small'),searchInventory=inventory.textContent
 hero.querySelector('h1').textContent='Was möchtest du wissen?'
 input.placeholder='Thema, Frage oder Aktenzeichen'
 const controls=document.createElement('div')
 controls.innerHTML=`<div class="rrScope">
 <label>Ebene<select id="rsLevel"><option value="">Alle Ebenen</option><option value="town">Kommunen</option><option value="district">Landkreis Esslingen</option><option value="region">Region Stuttgart</option></select></label>
 <label>Jahr<select id="rsYear"><option value="">Alle Jahre</option></select></label>
 <label>Gremium · Sitzungen<select id="rsBody"><option value="">Alle Gremien</option></select></label>
 </div><div class="rsActions"><button id="rsReset">Zurücksetzen</button><button id="rsProject">Als Projekt anlegen</button></div>
 <div id="rsResults"></div>`
 top.append(controls)
 function fold(label,...nodes){
  const box=document.createElement('details')
  box.className='rsFold'
  const title=document.createElement('summary')
  title.textContent=label
  nodes[0].before(box)
  box.append(title,...nodes)
  return box
 }
 const scope=fold('Filter',controls.querySelector('.rrScope'))
 const actions=controls.querySelector('.rsActions')
 actions.prepend(scope)
 const extra=fold('Weitere Treffer',el('rsResults'))
 const modeLabel=document.createElement('label')
 modeLabel.append('Suchbereich',el('where'))
 scope.querySelector('.rrScope').prepend(modeLabel)
 scope.append(el('rsReset'))
 extra.querySelector('summary').id='rsSummary'

 const list=el('list')
 fold('Kommunale Filter, PDF-Archiv und Quellen',...[...page.children].filter(x=>x.compareDocumentPosition(list)&Node.DOCUMENT_POSITION_FOLLOWING))
 list.before(el('count'))

 const level=el('rsLevel'),year=el('rsYear'),body=el('rsBody'),results=el('rsResults')
 const region=meetings._extra?.['Region Stuttgart']
 let indexVrs={},regionalSources=[],regionalPDF=[],loading=false
 async function unpackRegion(){
  if(loading||!region?.packedIndex)return
  loading=true
  try{
   const data=region.packedIndex
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0))
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   indexVrs=await new Response(stream).json()
   regionalSources=Object.entries(indexVrs.articles||{}).map(([url,a])=>({
    ...a,url,keywords:a.words.join(' '),stale:indexVrs.failed?.includes(url)
   }))
   regionalPDF=Object.entries(indexVrs.pdfs||{})
  }catch{indexVrs={error:true}}
  delete region.packedIndex
  loading=false
  options()
  if(!top.hidden)draw()
 }
 const byDate=(a,b)=>b.day.localeCompare(a.day)
 const sessions=[]
 function collect(scope,town,rows){
  for(const s of rows||[])sessions.push({scope,town,day:s.day,bodies:[s.body||'Gemeinderat'],url:s.url,protocol:s.protocol,
   titles:(s.items||[]).map(x=>[x[0],x[1],x[5],s.facts?.[x[0]]?.vote].filter(Boolean).join(' · ')),stale:s.stale})
 }
 for(const [town,row] of Object.entries(meetings))if(town!=='_extra')collect('town',town,row.sessions)
 collect('region','Region Stuttgart',region?.sessions)
 const base='https://eslra-sitzungsdienst.komm.one/bi/'
 let district,loaded=false,timer,view='searchTab'
 function options(){
  const available=sessions.filter(s=>!level.value||s.scope===level.value)
  const years=new Set([...el('year').options].map(o=>o.value).filter(x=>/^20\d\d$/.test(x)))
  for(const a of regionalSources)if(a.day)years.add(a.day.slice(0,4))
  for(const s of sessions)years.add(s.day.slice(0,4))
  for(const [field,values] of [[year,[...years].sort().reverse()],[body,[...new Set(available.flatMap(s=>s.bodies))].sort((a,b)=>a.localeCompare(b,'de'))]]){
   const old=field.value
   field.length=1
   for(const v of values)field.add(new Option(v,v))
   if(values.includes(old))field.value=old
  }
 }
 options()
 county.then(k=>{
  district=k;loaded=true
  for(const s of k?.sessions||[])sessions.push({scope:'district',town:'Landkreis Esslingen',day:s.date,bodies:s.groups,url:base+s.id,
   titles:s.items.map(i=>[i.top,i.title,...Object.values(i.vo)].join(' · ')),title:s.title,
   stale:!s.stamp||s.groups.some(g=>k.failed.includes(g)),docs:[s,...s.items].flatMap(i=>Object.entries(i.docs))})
  options();draw()
 })
 function add(parent,tag,text){
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node
 }
 function link(parent,title,url){
  if(!/^https:\/\//.test(url))return add(parent,'span',title)
  const a=add(parent,'a',title+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a
 }
 function group(title,rows,render){
  if(!rows.length)return
  const panel=add(results,'details','')
  panel.open=extra.open&&!results.querySelector('details[open]')
  add(panel,'summary',title+' · '+rows.length)
  let offset=0
  function more(){
   panel.querySelector(':scope > button')?.remove()
   for(const row of rows.slice(offset,offset+10))render(add(panel,'div',''),row)
   offset+=10
   if(offset<rows.length)add(panel,'button','Weitere anzeigen').onclick=more
  }
  more()
 }
 function draw(){
  if(view!=='searchTab')return
  const raw=input.value.trim(),plan=rrPlan(raw),mode=el('where').value
  const local=!level.value||level.value==='town'
  const town=local&&el('city').value
  const y=year.value,g=body.value
  const scoped=!local||!!g||!!(y&&![...el('year').options].some(o=>o.value===y))
  page.classList.toggle('rsOff',scoped)
  extra.hidden=!raw&&!level.value&&!g&&!y
  extra.open=scoped
  scope.querySelector('summary').textContent=[level,year,body,el('where')].filter(f=>f.value&&f.value!=='all').map(f=>f.selectedOptions[0].textContent).join(' · ')||'Filter'
  hero.classList.toggle('rsTyped',!!raw)
  el('rsProject').hidden=!raw||!local
  results.replaceChildren()
  const summary=el('rsSummary')
  summary.textContent=''
  if(!raw&&!level.value&&!g&&!y)return
  const matches=t=>!raw||rrMetadata(plan,raw,t)
  const docs=new Map(),byLevel={town:[],district:[],region:[]}
  const scan=mode!=='meta'&&plan.words.length&&plan.words.every(w=>w.length>=2&&!/\d/.test(w))
  for(const s of sessions){
   if(level.value&&level.value!==s.scope||y&&!s.day.startsWith(y)||g&&!s.bodies.includes(g)||town&&s.scope==='town'&&s.town!==town)continue
   const prefix=[s.town,s.day,...s.bodies,s.title].join(' ')
   const titles=s.titles.filter(t=>matches(prefix+' '+t))
   let documentHit=false
   for(const [url,name] of s.docs||[]){
    const pages=district.pages?.[url]||[]
    let numbers=[]
    if(scan){
     const hits=plan.sets.map(words=>pages.flatMap((tokens,i)=>tokens.some(t=>words.some(w=>t.includes(w)))?[i+1]:[]))
     if(hits.every(x=>x.length))numbers=[...new Set(hits.flat())].sort((a,b)=>a-b)
    }
    if(numbers.length||mode!=='pdf'&&matches(name)){
     documentHit=true;docs.set(url,{name,url,numbers})
    }
   }
   if(mode!=='pdf'&&(matches(prefix)||titles.length||documentHit))byLevel[s.scope].push({...s,titles})
  }
  const cases=local&&!g&&mode!=='pdf'&&raw?startCases.savedItems().filter(r=>
   (!town||r.city===town)&&(!y||String(r.period)===y||r.periods?.map(String).includes(y))&&matches([r.city,r.title,r.ref,r.party].join(' '))):[]
  const plans=[]
  if(local&&!g&&raw&&mode!=='pdf'&&(!y||y==='2026')){
   for(const b of budgets)if(!town||town===b.name)for(const [code,label] of Object.entries(labels)){
    const value=b.values?.[code]
    if(Number.isFinite(value?.[0])&&matches([b.name,label,code].join(' ')))plans.push({town:b.name,label,value,url:b.url})
   }
  }
  const count=Object.values(byLevel).flat().length
  const includeRegion=!level.value||level.value==='region'
  const publications=includeRegion&&!g&&mode!=='pdf'
   ?regionalSources.filter(r=>(!y||r.day.startsWith(y))&&matches(['Region Stuttgart',r.title,r.type,mode==='meta'?'':r.keywords].join(' '))).sort(byDate):[]
  const foundPDF=[]
  if(includeRegion)for(const [url,p] of regionalPDF){
   const refs=p.refs.filter(r=>(!y||r.day.startsWith(y))&&(!g||r.body===g))
   if(!refs.length)continue
   const numbers=[]
   if(scan)p.pages?.forEach((words,i)=>{
    if(plan.sets.every(group=>group.some(w=>words.includes(w))))numbers.push(i+1)
   })
   const ref=mode!=='pdf'&&refs.find(r=>matches([r.title,r.body,indexVrs.articles[r.source]?.title].join(' ')))
   if(numbers.length||(!raw&&mode==='pdf'&&p.status==='ok')||ref)
    foundPDF.push({...p,...(ref||refs[0]),refs,url,numbers})
  }
  summary.textContent=[includeRegion&&loading?'Region wird geladen …':'',foundPDF.length===1?"1 regionales PDF":foundPDF.length+" regionale PDFs",publications.length===1?'1 Regionalquelle':publications.length+' Regionalquellen',count+' Sitzungstermine',cases.length+' Vorgänge',docs.size+' Kreisdokumente',plans.length+' Planpositionen'].filter(x=>x&&!x.startsWith('0 ')).join(' · ')||(scoped?'Keine passenden Treffer':'Weitere Quellen und Suchumfang')
  group('Region Stuttgart · Veröffentlichungen',publications,(row,r)=>{
   add(row,'small',[r.day.split('-').reverse().join('.'),r.type,r.stale?'Stand prüfen':''].filter(Boolean).join(' · '))
   link(row,r.title,r.url)
   if(r.note)add(row,'p',r.note)
   if(Object.keys(r.links).length){
    const files=add(row,'details','')
    add(files,'summary','Verlinkte PDFs · '+Object.keys(r.links).length)
    for(const [url,name] of Object.entries(r.links))link(files,indexVrs.pdfs[url]?.refs.find(ref=>ref.source===r.url)?.title||name,url)
   }
  })
  group('Region Stuttgart · PDF-Dokumente',foundPDF.sort(byDate),(row,r)=>{
   const source=indexVrs.articles[r.source]
   add(row,'small',[r.day.split('-').reverse().join('.'),r.body||source?.title,r.failed?'Abruf offen':r.pending?'Aktualisierung ausstehend':'',r.numbers.length?'Volltext':r.status==='ok'?'Titel oder Quelle':'Nur Titel oder Quelle'].filter(Boolean).join(' · '))
   link(row,r.title,r.url)
   for(const n of r.numbers.slice(0,12))link(row,'S. '+n,r.url+'#page='+n)
   if(r.numbers.length>12){
    const pages=add(row,'details','')
    add(pages,'summary','Weitere Trefferseiten · '+(r.numbers.length-12))
    pages.ontoggle=()=>{
     if(pages.open&&!pages.querySelector('a'))
      for(const n of r.numbers.slice(12))link(pages,'S. '+n,r.url+'#page='+n)
    }
   }
   link(row,'Zur Quelle',r.source)
   if(r.refs.length>1){
    const refs=add(row,'details','')
    add(refs,'summary','Weitere Quellen · '+(r.refs.length-1))
    for(const ref of r.refs)if(ref.source!==r.source)
     link(refs,indexVrs.articles[ref.source]?.title||ref.body,ref.source)
   }
  })
  if(includeRegion&&!loading){
   const missing=(region?.sessions||[]).filter(s=>!s.items?.length).length
   const readable=regionalPDF.filter(([,p])=>p.status==='ok').length
   const info=add(results,'details','')
   add(info,'summary','Region Stuttgart · Datenstand und Grenzen')
   add(info,'p',[
    indexVrs.checked?'Stand '+indexVrs.checked.split('-').reverse().join('.'):'Veröffentlichungen fehlen',
    region?missing+' von '+region.sessions.length+' Terminen ohne erfasste Tagesordnung':'Termine fehlen',
    regionalSources.length+' von '+(indexVrs.total||0)+' Verbandsseiten',
    readable+' von '+regionalPDF.length+' PDFs im Volltext',
    regionalPDF.filter(([,p])=>p.status==='empty').length+' PDFs ohne lesbaren Text',
    regionalPDF.filter(([,p])=>p.failed).length+' PDF-Abrufe offen',
    indexVrs.failed?.length?indexVrs.failed.length+' Seitenabrufe offen':'',
    region?.error||indexVrs.error?'Abruf offen':''
   ].filter(Boolean).join(' · '))
   add(info,'p','Das Jahr bezieht sich bei PDFs auf die verlinkende Meldung oder Sitzung. Undatierte Unterlagen erscheinen unter „Alle Jahre“. Verbandsmeldungen sind keine Beschlussprotokolle.')
   add(info,'p','Die Volltextsuche prüft Wörter auf derselben Seite. Bilddateien und Scans ohne Text lassen sich nur über den Titel oder die Quelle finden.')
  }
  if((!level.value||level.value==='district')&&!district)add(results,'p',loaded?'Kreisdaten fehlen.':'Kreisdaten werden geladen …')
  group('Vorgänge',cases,(row,r)=>{
   add(row,'small',r.city+' · '+r.period)
   add(row,'button',r.title).onclick=()=>startCases.openSaved(rrCase(r).id,'Aus der Recherche')
  })
  for(const [scope,title] of [['town','Kommunale Sitzungen'],['district','Landkreis Esslingen'],['region','Region Stuttgart']]){
   group(title,byLevel[scope].sort((a,b)=>b.day.localeCompare(a.day)),(row,s)=>{
    add(row,'small',s.day.split('-').reverse().join('.')+' · '+s.town+(s.stale?' · Stand prüfen':''))
    link(row,s.bodies.join(', '),s.url)
    if(scope==='region'&&s.protocol)link(row,'Öffentliches Protokoll',s.protocol)
    if(!s.titles.length&&!s.items&&scope==='region'&&!s.stale)add(row,'small','Termin · Tagesordnung in der Quelle prüfen')
    for(const t of s.titles)add(row,'p',t)
   })
  }
  group('Kreisdokumente',[...docs.values()],(row,d)=>{
   link(row,d.name||'Dokument',base+d.url)
   for(const n of d.numbers)link(row,'S. '+n,base+d.url+'#page='+n)
  })
  group('Kommunale Planansätze 2026 · ordentlicher Aufwand',plans,(row,p)=>{
   add(row,'small',p.town+' · Planwert')
   link(row,p.label+' · '+p.value[0].toLocaleString('de-DE')+' €',p.url.split('#')[0]+(p.value[2]?'#page='+p.value[2]:''))
  })
 }
 function run(){
  clearTimeout(timer)
  if(view==='askTab')ask(input.value)
  else if(view==='trendTab'){
   trendFilter.dispatchEvent(new Event('input'))
  }else draw()
 }
 function defer(){clearTimeout(timer);timer=setTimeout(run,300)}
 input.addEventListener('input',defer)
 input.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing)return
  if(view==='searchTab'&&!level.value&&input.value.trim().endsWith('?'))el('askTab').click()
  else run()
 })
 hero.addEventListener('click',e=>{if(e.target.closest('button'))defer()})
 level.onchange=()=>{body.value='';options();draw()}
 body.onchange=draw
 year.onchange=()=>{
  const field=el('year')
  if([...field.options].some(o=>o.value===year.value)){field.value=year.value;field.dispatchEvent(new Event('change'))}
  draw()
 }
 for(const id of ['rrExpand','where','city','year'])el(id).addEventListener('change',()=>{
  if(id==='year')year.value=/^20\d{2}$/.test(el(id).value)?el(id).value:''
  defer()
 })
 el('reset').addEventListener('click',()=>{level.value=year.value=body.value='';options();draw()})
 el('rsReset').onclick=()=>{el('where').value='all';el('reset').click()}
 el('rsProject').onclick=()=>rrOwnProjects.fromResearch(input.value.trim(),el('city').value)
 el('tabs').addEventListener('click',e=>{
  const id=e.target.closest('button')?.id
  top.hidden=!['searchTab','askTab','trendTab'].includes(id)
  if(top.hidden){clearTimeout(timer);return}
  view=id
  if(id==='searchTab')unpackRegion()
  controls.hidden=el('where').hidden=id!=='searchTab'
  const trending=id==='trendTab'
  hero.querySelector('h1').textContent=trending?trendIntro.querySelector('h1').textContent:'Was möchtest du wissen?'
  inventory.textContent=trending?trendIntro.querySelector('small').textContent:searchInventory
  input.hidden=hero.querySelector('.line').hidden=trending
  trendFilter.hidden=!trending
  if(trending)trendFilter.value=''
  if(view==='searchTab')input.dispatchEvent(new Event('input'))
  run()
 })
 top.hidden=true
 el('ask11').querySelector('header').hidden=true
 const trendFilter=el('findTerm')
 trendFilter.hidden=true
 trendFilter.placeholder='Trendbegriff filtern'
 trendFilter.setAttribute('aria-label',trendFilter.placeholder)
 input.after(trendFilter)
}
