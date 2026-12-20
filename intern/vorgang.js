function rrJoin(rows){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date())
 const groups=new Map(),out=[]
 for(const r of rows){
  if(r.stage!==4||!/^20\d\d-\d\d-\d\d$/.test(r.first)){out.push(r);continue}
  const link=/^https:\/\/(nuertingen|filderstadt|plochingen)\.gremien\.info\/meeting\/(\d+)/.exec(r.url)
  const top=/^TOP (.+?) · (.+)$/.exec(r.ref)
  const m=link&&rrFlows[link[1]+'-'+link[2]]
  const info=m&&top&&m[0]===r.first&&m[1][top[1]+'|'+r.title]
  let key
  if(info)key=[r.city,link[1],info[0]]
  else if(r.scope==='Sitzungsvorlage'&&/^https:\/\/[\w.-]+\.ris-portal\.de\//.test(r.url)){
   const parts=r.ref.split(' · '),id=parts.at(-1)
   if(parts.length>=3&&/^(?:Vorlage )?(?:\d{1,5}\/20\d\d|20\d\d\/\d{1,5})$/.test(id))key=[r.city,new URL(r.url).host,id,r.title]
  }
  if(!key){out.push(r);continue}
  const k=JSON.stringify(key)
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push({...r,info:info||[],bodyCode:info?top[2]:''})
 }
 for(const timeline of groups.values()){
  timeline.sort((a,b)=>a.first.localeCompare(b.first))
  const last=timeline.at(-1)
  if(timeline.length===1&&!last.info[4]&&!last.info[1]){out.push(last);continue}
  const decided=timeline.some(t=>t.info[3]==='beschließend'&&/Beschluss|angenommen|abgelehnt/i.test(t.info[4]))
  const stage=decided?3:timeline.some(t=>t.info[4])||new Set(timeline.filter(t=>t.first<today).map(t=>t.first)).size>1?2:4
  out.push({...last,timeline,stage,periods:timeline.map(t=>String(t.period)),
   state:decided?'Beschluss dokumentiert':stage===2?'Beratung dokumentiert':'',
   search:timeline.map(t=>t.search+' '+rrNorm(t.info[1]||'')).join(' ')})
 }
 return out
}
const rrStages=['Alle Fundstellen','Antrag erkannt','Beratungsverlauf ermittelt','Entscheidung dokumentiert','Weitere Beratungen und Vorlagen']
function rrStage(r){
 const decision=['Angenommen','Mit Änderungen angenommen','Abgelehnt','Teilweise abgelehnt','Ausschussbeschluss','Verwaltungsauftrag'].includes(r.state)
 if(decision&&r.decision&&r.date&&/^https:\/\//.test(r.final||''))return 3
 const advisory=['Ausschussempfehlung','Verwiesen','Kenntnisnahme','Ohne Abstimmung','Sammelberatung'].includes(r.state)
 if((advisory&&r.decision&&r.url)||r.steps.some(([d,g,u])=>g!=='RIS-Eintrag'&&/^https:\/\//.test(u||'')&&(!g.includes(' · TOP ')||d<=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date()))))return 2
 return 1
}
// Only join matching records within a municipality. Topic matches stay separate.
function rrCases(rows,data,authors,meetings){
 const norm=s=>rrNorm(String(s||'')).replace(/[^a-z0-9äöü]/g,'')
 const key=(c,y,ref,t)=>JSON.stringify([c,y,rrNorm(String(ref||'')).replace(/\s/g,''),norm(t)])
 const result=[],lookup=new Map(),claimed=new Set()
 for(const r of rows){
  const item={...r,period:2026,steps:[...r.history],detail:true}
  result.push(item)
  const k=key(r.city,2026,r.ref,r.title)
  lookup.set(k,lookup.has(k)?null:item)
 }
 for(const r of data){
  const [city,type,ref,title,period,url,,,day]=r,a=authors.get(r)
  if(type==='Amtsblatt')continue
  const event=rrEvidence.get?.(r)
  const k=key(city,period,ref,title)
  let item=lookup.get(k)
  if(!item&&!lookup.has(k)&&a?.related){
   item={city,ref,title,period,url,party:a.names.join(' + ')||'Nicht zugeordnet',state:'Ergebnis offen',steps:[],scope:type,warning:'Hinweis aus den Metadaten. Antragstellung und Urheberschaft in der Quelle prüfen.'}
   result.push(item)
   if(/\d{4}\/\d+|\d+\/\d{4}/.test(ref))lookup.set(k,item)
  }
  if(!item){
   if(!lookup.has(k)&&!a?.related&&title&&/^https:\/\//.test(url)){
    if(event&&claimed.has(event))continue
    if(event)claimed.add(event)
    result.push({events:event?[event]:[],city,ref,title,period,url,first:day,scope:type,stage:4,sort:day||String(period),search:rrNorm([title,ref,city].join(' '))})
   }
   continue
  }
  if(event&&!claimed.has(event)){(item.events??=[]).push(event);claimed.add(event)}
  if(day&&(!item.first||day<item.first))item.first=day
  if(item.url!==url&&url&&!item.steps.some(h=>h[2]===url))item.steps.push([day||'','RIS-Eintrag',url])
 }
 for(const [city,v] of Object.entries(meetings)){
  if(city==='_extra')continue
  for(const m of v.sessions||[])for(const [nr,title,,link,,ref] of m.items||[]){
   if(!ref||!/[0-9]/.test(ref))continue
   const item=lookup.get(key(city,Number(m.day.slice(0,4)),ref,title))
   if(!item)continue
   const fact=m.facts?.[nr]
   item.steps.push([m.day,m.body+' · TOP '+nr,m.protocol||link||m.url,fact?.vote?(fact.recommend?'Empfehlung · ':'')+fact.vote:''])
  }
 }
 const iso=d=>/^\d\d\.\d\d\.\d{4}$/.test(d)?d.split('.').reverse().join('-'):/^\d{4}-\d\d-\d\d$/.test(d)?d:''
 for(const r of result){
  if(r.stage===4)continue
  r.steps=r.steps.map(([d,...rest])=>[iso(d),...rest])
  if(r.final&&!r.steps.some(h=>h[2]===r.final))r.steps.push([iso(r.date),'Beschlussprotokoll',r.final])
  r.steps=r.steps.filter((h,i,l)=>l.findIndex(v=>v[2]===h[2]&&v[1]===h[1]&&v[0]===h[0])===i)
   .sort((a,b)=>(a[0]||'z').localeCompare(b[0]||'z'))
  r.stage=rrStage(r)
  r.sort=[iso(r.date),r.first||'',...r.steps.map(h=>h[0])].sort().at(-1)||String(r.period)
  r.search=rrNorm([r.city,r.title,r.ref,r.party,r.body,r.why,r.pos,r.money,r.decision,r.state,...r.steps.map(s=>s[1])].join(' '))
 }
 for(const event of rrEvidence.events||[]){
  if(claimed.has(event))continue
  const {city,title,m,nr}=event,ref='TOP '+nr+' · '+m.body
  result.push({city,title,ref,events:[event],first:m.day,url:m.url,period:+m.day.slice(0,4),stage:4,sort:m.day,scope:'Tagesordnungspunkt',search:rrNorm([city,title,ref].join(' '))})
 }
 const joined=rrJoin(result)
 for(const r of joined){
  const events=r.timeline?r.timeline.flatMap(t=>t.events||[]):r.events||[]
  if(!events.length)continue
  r.events=[...new Set(events)].sort((a,b)=>a.m.day.localeCompare(b.m.day))
  const best=r.events.filter(e=>e.stage===3).at(-1)||r.events.at(-1)
  if(r.stage===4||r.stage<best.stage||r.state==='Ergebnis offen'&&!r.decision){
   r.stage=best.stage;r.state=best.state
  }
  r.search+=' '+rrNorm(r.events.map(e=>e.m.body+' '+e.state+' '+e.vote).join(' '))
 }
 return joined.sort((a,b)=>Number(a.stage===4)-Number(b.stage===4)||b.period-a.period||b.stage-a.stage||Number(!!b.detail)-Number(!!a.detail)||b.sort.localeCompare(a.sort)||a.city.localeCompare(b.city,'de'))
}
function startCases(rows,data,authors,meetings){
 const el=id=>document.getElementById(id)
 function add(p,t,str,cls){const n=document.createElement(t);if(str)n.textContent=str;if(cls)n.className=cls;p.append(n);return n}
 const tab=add(el('tabs'),'button','Vorgangsradar');tab.id='caseTab';tab.setAttribute('aria-pressed','false')
 const root=document.createElement('section');root.id='cases16';root.hidden=true;el('extraPage').before(root)
 root.innerHTML=`<header><small>LANDKREIS ESSLINGEN · ANTRÄGE UND BERATUNGEN</small>
 <h1>Vom Antrag zum Beschluss</h1><div>Was wurde wo beraten und wie ging es aus?</div>
 <svg viewBox="0 0 220 124" aria-hidden="true"><circle cx="158" cy="58" r="52" fill="#ffda88"/>
 <g transform="rotate(-10 75 55)"><rect x="30" y="12" width="82" height="102" rx="8" fill="#78bca6"/><path stroke="#10544e" stroke-width="5" d="M45 33h48M45 47h32"/></g>
 <rect x="69" y="16" width="86" height="104" rx="8" fill="#d9f3e8"/><path stroke="#448e80" stroke-linecap="round" stroke-width="6" d="M86 37h43M86 53h51M86 69h36M86 85h24"/>
 <circle cx="156" cy="87" r="33" fill="#0b443f"/><path d="M139 87l12 11 22-24" stroke="#ffda88" stroke-width="7" stroke-linecap="round" fill="none"/></svg></header>
 <label>Thema oder Aktenzeichen<input id="caseQ" type="search" placeholder="z. B. Grundsteuer C, Bücherei oder HA/063/2026"></label>
 <div class="caseFilters"><label>Kommune<select id="caseCity"></select></label><label>Jahr<select id="caseYear"></select></label><label>Fraktion oder Gruppe<select id="caseParty"></select></label><label>Beratungsstand<select id="caseState"></select></label></div>
 <div id="caseStages" role="group" aria-label="Nachweisstand"></div>
 <div class="caseTools"><details><summary>Was ist belegt?</summary>
 <p>Bei einer Suche nach Thema oder Aktenzeichen erscheinen zusätzlich passende Tagesordnungspunkte und Vorlagen. Sie belegen für sich allein weder einen Antrag noch einen Beschluss. Sitzungen mit gemeinsamer Vorlagenkennung werden nach Möglichkeit als eine Fundstelle gezählt. Gleiche Titel allein reichen dafür nicht. Zu einem Antrag können mehrere Fundstellen gehören.</p>
 <p><b>Antrag erkannt</b> · Der Titel oder das Dokument weist auf einen Antrag hin. Eine Beratung ist hier noch nicht belegt.</p>
 <p><b>Beratungsverlauf ermittelt</b> · Mindestens eine Beratung oder ein zugehöriges Protokoll ist verknüpft. Dazu zählen auch Empfehlungen, Verweisungen und Kenntnisnahmen.</p>
 <p><b>Entscheidung dokumentiert</b> · Ein datiertes Protokoll oder ein veröffentlichtes Beschlussergebnis liegt vor. Ein Beschluss-PDF allein belegt keine Zustimmung. Auch Ablehnungen, Ausschussbeschlüsse und Verwaltungsaufträge zählen dazu. Ein Auftrag zur Prüfung ist keine Zusage zur Umsetzung.</p>
 <p>Die vertiefte Antragsauswertung betrifft bisher 2026. Ein fehlender Nachweis lässt offen, was der Rat entschieden hat. Beträge im Antrag belegen keine tatsächlichen Ausgaben.</p></details>
 <button id="caseReset" type="button">Zurücksetzen</button></div>
 <p id="caseCount" role="status"></p><div id="caseList"></div><button id="caseMore">Weitere Fundstellen</button>`
 const q=el('caseQ'),more=el('caseMore'),list=el('caseList'),stages=el('caseStages')
 let stage=0
 const filters=[['caseCity','city','Alle Kommunen'],['caseYear','period','Alle Jahre'],['caseParty','party','Alle Gruppen'],['caseState','state','Alle Ergebnisse']]
 const fmt=d=>d?d.split('-').reverse().join('.'):''
 function source(p,u,label){
  if(!/^https:\/\//.test(u))return
  const a=add(p,'a',label+' ↗');a.href=u;a.target='_blank';a.rel='noopener noreferrer'
 }
 function field(p,label,value){
  if(!value||value==='-')return
  add(p,'h4',label);add(p,'p',value)
 }
 // Suggest other towns by title, never append these as stages of the same case.
 function compare(parent,r){
  const skip=new Set('antrag anträge fraktion gemeinderat gemeinderats haushaltsantrag haushaltsanträge haushalt haushaltsplan gemeinde stadt beschluss beratung beschlussfassung grünen grüne freie wähler gemeinderatssitzung durch einer eines über sowie weiteren weitere einen betreff'.split(' '))
  const words=t=>[...new Set((rrNorm(t).match(/[a-zäöü]+/g)||[]).filter(w=>w.length>=5&&!skip.has(w)))]
  const terms=words(r.title)
  if(!terms.length)return
  const best=new Map()
  for(const other of records){
   if(other.stage===4||other.city===r.city)continue
   const common=words(other.title).filter(w=>terms.includes(w))
   if(common.length<2&&!common.some(w=>w.length>=9))continue
   const score=common.reduce((n,w)=>n+w.length,0)
   if(score>(best.get(other.city)?.score||0))best.set(other.city,{other,score,common})
  }
  if(!best.size)return
  const similar=add(parent,'details')
  add(similar,'summary','Ähnliche Titel in anderen Kommunen ('+best.size+')')
  add(similar,'p','Je Kommune ein Vergleich nach Titelwörtern, auch außerhalb der Filter. Die Vorgänge sind eigenständig.')
  for(const {other,common} of [...best.values()].sort((a,b)=>b.score-a.score)){
   const part=add(similar,'p')
   add(part,'b',other.city+' · '+other.period+' · '+(other.detail?other.state:'Hinweis aus RIS-Titel'))
   add(part,'br');source(part,other.url,other.title)
   add(part,'br');add(part,'small','Gemeinsame Wörter · '+common.join(', '))
  }
 }
 function outcomes(box,r){
  for(const e of r.events||[]){
   const line=add(box,'div')
   add(line,'small',fmt(e.m.day)+' · '+e.m.body+' · TOP '+e.nr)
   rrResult(line,e)
   startCalendar.back?.(line,{city:e.city,first:e.m.day,url:e.m.url,title:e.title,nr:e.nr})
  }
  // Common, distinctive project stem only. These remain separate cases.
  const stem=t=>rrNorm(t.split(/\s+[–—-]\s+/)[0]).trim()
  const name=stem(r.title)
  if(name.length<32||name.split(/\s+/).length<4||name===rrNorm(r.title))return
  const related=records.filter(t=>t.city===r.city&&t.title!==r.title&&stem(t.title)===name&&t.url!==r.url)
  if(!related.length)return
  const d=add(box,'details')
  add(d,'summary','Möglicherweise verwandte Beratungen · '+related.length)
  add(d,'small','Gleicher Titelanfang · eigenständige Vorlagen')
  for(const t of related){
   const line=add(d,'p')
   source(line,t.url,(fmt(t.first)||t.period)+' · '+t.title)
   for(const e of t.events||[])rrResult(line,e)
  }
 }
 function card(r){
  const box=add(list,'article')
  rrMark(box,rrCase(r))
  rrProjectLink(box,r.city,r.title)
  if(r.timeline){
   const created=r.timeline.find(t=>t.info[2])?.info[2]
   add(box,'small',[r.city,r.info[1],created&&'Vorlage vom '+fmt(created)].filter(Boolean).join(' · '))
   add(box,'h3',r.title)
   add(box,'span',r.state||r.scope,'caseBadge caseLevel'+r.stage)
   outcomes(box,r)
   const d=add(box,'details')
   add(d,'summary','Verlauf und Quellen · '+r.timeline.length+' Station'+(r.timeline.length===1?'':'en'))
   const ol=add(d,'ol')
   for(const t of r.timeline){
    const li=add(ol,'li'),[uid,no,date,role,vote,excerpt,url]=t.info
    const body=t.session?.body||(t.city==='Nürtingen'&&({GR:'Gemeinderat',VA:'Verwaltungsausschuss',BA:'Bau-, Planungs- und Umweltausschuss'})[t.bodyCode])
    add(li,'b',[fmt(t.first),body||'',t.ref].filter(Boolean).join(' · '))
    if(t.title!==r.title)add(li,'p',t.title)
    add(li,'p',[role==='vorberatend'?'Vorberatung':role==='beschließend'?'Beschlussfassung':role,vote||'Ergebnis nicht ausgewertet'].filter(Boolean).join(' · '))
    if(excerpt&&excerpt!==vote)add(li,'p',excerpt.startsWith(vote)?excerpt.slice(vote.length).trim():excerpt)
    source(li,t.url,'Zur Sitzung')
    startCalendar.back?.(li,t)
    if(url){li.append(' · ');source(li,url,'Vorlage')}
   }
   return
  }
  if(r.stage===4||r.events?.length&&!r.steps){
   const code=(r.ref||'').split(' · ').at(-1)
   const body=r.city==='Nürtingen'?({GR:'Gemeinderat',VA:'Verwaltungsausschuss',BA:'Bau-, Planungs- und Umweltausschuss'}[code]||''):''
   add(box,'small',[r.city,fmt(r.first)||r.period,body,r.ref].filter(Boolean).join(' · '))
   add(box,'h3',r.title)
   add(box,'span',r.scope,'caseBadge caseLevel1')
   outcomes(box,r)
   if(!r.events?.length)add(box,'p','Antragsteller und Ergebnis sind hier nicht gesondert ausgewertet.','caseNote')
   source(box,r.url,'Zur Originalquelle')
   return
  }
  add(box,'small',[r.city,r.period,r.ref].filter(Boolean).join(' · '))
  add(box,'h3',r.title)
  if(r.detail&&['Haushaltsanträge','Sachanträge'].includes(r.scope)){
   const draft=add(box,'button','Als Antragsvorlage verwenden →','rrProjectLink')
   draft.type='button';draft.onclick=()=>rrMotions.open(r)
  }
  const line=add(box,'div',null,'caseLine')
  add(line,'span',rrStages[r.stage],'caseBadge caseLevel'+r.stage)
  if(r.state!=='Ergebnis offen')add(line,'span',r.state)
  add(line,'span',r.party)
  outcomes(box,r)
  if(r.warning)add(box,'p',r.warning,'caseNote')
  const d=add(box,'details')
  add(d,'summary','Verlauf und Quellen')
  d.ontoggle=()=>{
   if(!d.open||d.children.length>1)return
   const flow=add(d,'ol')
   const initial=add(flow,'li')
   add(initial,'b',r.first?'RIS-Eintrag · '+fmt(r.first):'Ausgangsdokument')
   field(initial,'Antrag · Auszug',r.body);field(initial,'Begründung · Auszug',r.why)
   source(initial,r.url,'Originalquelle')
   if(r.pos||r.money&&r.money!=='-'){
    const budget=add(initial,'div',null,'caseMoney')
    field(budget,'Haushaltsstelle laut Antrag',r.pos);field(budget,'Finanzielle Auswirkungen laut Antrag',r.money)
    add(budget,'small','Ob der Betrag in den Haushaltsplan übernommen wurde, ist hier nicht belegt.')
   }
   for(const [day,g,u,vote] of r.steps){
    const step=add(flow,'li');add(step,'b',[fmt(day),g].filter(Boolean).join(' · '))
    if(vote)add(step,'p',vote)
    source(step,u,'Zur Beratung')
    startCalendar.back?.(step,{city:r.city,url:u,first:day,title:r.title})
   }
   const final=add(flow,'li')
   add(final,'b',[r.state,r.date].filter(Boolean).join(' · '))
   if(r.state==='Ergebnis offen')add(final,'p','Es liegt keine eindeutige Entscheidung vor.')
   if(r.decision)add(final,'p',r.decision)
   field(final,'Abstimmung über den Beschlusstext',r.vote)
   source(final,r.final,'Beschlussprotokoll')
   compare(d,r)
   startBorder.related?.(d,r.city,r.title)
  }
 }
 let records,limit=15,filtersReady=false
 // Shared index for the calendar and the case view. Never join on topic words.
 let history
 function indexHistory(){
  const groups=new Map()
  function key(city,ref,title){
   const id=String(ref||'').trim()
   if(/^\d{10,22}$/.test(id))return JSON.stringify([city,id])
   if(/^(?:Vorlage )?(?:\d{1,5}\/20\d\d|20\d\d\/\d{1,5})$/.test(id))return JSON.stringify([city,id,title])
   if(/^[A-Z]{1,6}[ /-]\d{1,6}\/20\d\d$/i.test(id))return JSON.stringify([city,id])
  }
  function put(k,t){
   if(!k)return
   if(!groups.has(k))groups.set(k,[])
   const a=groups.get(k)
   const prev=a.find(p=>p.first===t.first&&p.url===t.url&&String(p.nr||'').replace(/[.]$/,'')===String(t.nr||'').replace(/[.]$/,''))
   if(!prev)a.push(t)
   else if(t.session){
    prev.session=t.session
    prev.bodyCode=t.bodyCode
    if(!prev.info[4]&&t.info[4])prev.info.splice(3,2,...t.info.slice(3,5))
   }
  }
  for(const r of catalog())for(const t of r.timeline||[]){
   const nr=(/TOP ([^ ·]+)/.exec(t.ref)||[])[1]
   put(key(t.city,t.info[0]||t.ref.split(' · ').at(-1),t.title),{...t,nr,info:[...t.info]})
  }
  for(const [city,v] of Object.entries(meetings)){
   for(const m of v.sessions||[])for(const [nr,title,,link,,id] of m.items||[]){
    const fact=m.facts?.[nr]
    const info=[id,'','',fact?.recommend?'vorberatend':'',fact?.vote||'','','']
    put(key(city,id,title),{city,title,first:m.day,url:m.url,ref:'TOP '+nr,nr:String(nr),bodyCode:m.body,info,session:m})
   }
  }
  for(const a of groups.values())a.sort((x,y)=>x.first.localeCompare(y.first))
  return (city,x)=>groups.get(key(city,x[5],x[1]))||[]
 }
 function catalog(){return records??=rrCases(rows,data,authors,meetings)}
 startCases.history=(city,x)=>(history??=indexHistory())(city,x)
 startCases.show=(city,x,m)=>{
  const timeline=startCases.history(city,x).filter(t=>t.first<m.day||t.first===m.day&&t.url===m.url)
  if(!timeline.length)return
  tab.click()
  el('caseReset').click()
  el('caseCity').value=city
  q.value=x[1]
  list.replaceChildren()
  stages.hidden=true
  more.hidden=true
  el('caseCount').textContent='Einzelansicht bis '+fmt(m.day)+' · Filter ändern oder zurücksetzen für die Suche'
  card({...timeline.at(-1),info:timeline.find(t=>t.info[1])?.info||timeline.at(-1).info,timeline,state:'Beratungsverlauf',stage:2})
  list.querySelectorAll('details')[list.querySelectorAll('details').length-1].open=true
  list.scrollIntoView({block:'start'})
 }

 function draw(){
  stages.hidden=false
  const terms=rrNorm(q.value.trim()).split(/\s+/).filter(Boolean)
  const showAgenda=terms.length>0&&!el('caseParty').value&&!el('caseState').value
  stages.lastElementChild.hidden=!showAgenda
  if(!showAgenda&&stage===4)stage=0
  if(!terms.length&&!stage&&!filters.some(([id])=>el(id).value)){
   Array.from(stages.children).forEach((btn,i)=>{
    btn.setAttribute('aria-pressed',String(i===0))
    btn.lastChild.textContent=''
   })
   el('caseCount').textContent=''
   list.replaceChildren()
   more.hidden=true
   return
  }
  const base=records.filter(r=>(r.stage!==4||showAgenda)&&filters.every(([id,k])=>!el(id).value||el(id).value===String(r[k])||(k==='period'&&r.periods?.includes(el(id).value)))&&terms.every(w=>w.length===1?r.search.split(/[^a-zäöü0-9]+/).includes(w):r.search.includes(w)))
  const counts=[base.length,0,0,0,0]
  for(const r of base)counts[r.stage]++
  Array.from(stages.children).forEach((btn,i)=>{
   btn.setAttribute('aria-pressed',String(stage===i))
   btn.lastChild.textContent=counts[i].toLocaleString('de-DE')
  })
  const matches=stage?base.filter(r=>r.stage===stage):base
  const n=matches.length,cities=new Set(matches.map(r=>r.city)).size
  el('caseCount').textContent=n?n+' Fundstelle'+(n===1?'':'n')+' in '+cities+' Kommune'+(cities===1?'':'n'):'Keine Fundstelle für diese Auswahl. Andere Kategorie wählen oder Filter zurücksetzen.'
  if(stage===0&&counts[4]&&counts[4]<n)el('caseCount').textContent+=' · davon '+counts[4]+' weitere Beratungen und Vorlagen'
  list.replaceChildren();matches.slice(0,limit).forEach(card);more.hidden=n<=limit
 }
 startCases.savedItems=catalog
 startCases.openSaved=(id,label='Gemerkter Vorgang')=>{
  const r=catalog().find(r=>rrCase(r).id===id)
  if(!r)return
  tab.click();el('caseReset').click()
  list.replaceChildren();stages.hidden=more.hidden=true
  el('caseCount').textContent=label+' · Filter ändern oder zurücksetzen für die Suche'
  card(r);list.scrollIntoView({block:'start'})
 }
 rrMotions.rows=rows;rrMotions()
 rrSetupProjects(root,tab)
 rrOwnProjects.ready?.()
 function resetLimit(){limit=15;draw()}
 function init(){
  catalog()
  rrStages.forEach((text,i)=>{
   const button=add(stages,'button',text)
   button.type='button';add(button,'span')
   button.onclick=()=>{stage=i;resetLimit()}
  })
  for(const [id,k,label] of filters){
   const menu=el(id);menu.add(new Option(label,''))
   const values=[...new Set(records.flatMap(r=>k==='period'&&r.periods?r.periods:[String(r[k]||'')]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'de'))
   if(k==='period')values.reverse()
   for(const v of values)menu.add(new Option(v,v))
   menu.onchange=resetLimit
  }
  q.oninput=resetLimit;more.onclick=()=>{limit+=15;draw()}
  el('caseReset').onclick=()=>{q.value='';for(const [id] of filters)el(id).value='';stage=0;resetLimit()}
  draw()
 }
 el('tabs').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return
  root.hidden=b!==tab;tab.setAttribute('aria-pressed',String(!root.hidden))
  if(root.hidden)return
  for(const id of ['trends','searchPage','fr','extraPage','hh100','md97','ask11','session12'])if(el(id))el(id).hidden=true
  for(const t of el('tabs').children)t.setAttribute('aria-pressed',String(t===tab))
  if(!filtersReady){init();filtersReady=true}
 })
}
