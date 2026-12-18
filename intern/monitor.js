// Per-project read receipts. Only opaque fingerprints and timestamps persist.
function rrMonitorItems(p,records,annual,meetings,plans,documents){
 const {cases,money,group}=rrOwnHits(p,records,annual)
 const match=rrOwnMatch(p),items=new Map(),ignored=new Set(),covered=new Set()
 const local=c=>rrProjectTown(c)===rrProjectTown(p.city)
 const pair=(day,title)=>JSON.stringify([day,String(title).trim().toLowerCase()])
 const eur=v=>v.toLocaleString('de-DE',{style:'currency',currency:'EUR'})
 function put(type,id,body,title,description,action,scope='core'){
  const key=rrFingerprint([type,id])
  items.set(key,{key,type,scope,hash:rrFingerprint(body),title,description,action})
 }
 for(const {r,id} of cases){
  const steps=r.timeline||[r]
  for(const t of steps){
   const key=pair(t.first,t.title)
   if(p.votes[id]===-1){ignored.add(key);continue}
   covered.add(key)
   const ref=t.info?.[1]||t.ref
   const identity=[t.first||t.period,ref,t.title]
   const votes=[t.info?.[4],t.vote,t.decision,...(t.events||[]).map(e=>e.vote)].filter(Boolean)
   const note=[t.first,ref,...new Set(votes.length?votes:[t.state])].filter(Boolean).join(' · ')
   put('Beratung',identity,[t.info?.[3],t.info?.[5],votes,t.state,t.steps,t.history],t.title,note,{id})
   for(const url of [t.info?.[6],t.final,...(t.events||[]).flatMap(e=>[e.pdf,e.m?.protocol])]){
    if(url&&url!==t.url)put('Dokument',url,url,t.title,ref,{url})
   }
  }
 }
 for(const m of meetings){
  if(!local(m.c))continue
  for(const [nr,title,file,url,,ref] of m.items||[]){
   const key=pair(m.day,title)
   if(ignored.has(key)||!match.reason(title,ref))continue
   const fact=m.facts?.[nr],note=[m.day,m.body,'TOP '+nr,fact?.vote].filter(Boolean).join(' · ')
   if(!covered.has(key))put('Tagesordnung',[m.day,m.body,nr],[title,ref,fact?.vote,fact?.recommend],title,note,{meeting:m})
   for(const link of [file&&url,m.resolutions?.[nr],m.protocol]){
    if(link)put('Dokument',link,link,title,note,{url:link})
   }
  }
 }
 for(const [r,links] of documents||[]){
  if(!local(r[0])||ignored.has(pair(r[8],r[3]))||!match.reason(r[3],r[2]))continue
  for(const [url] of links)if(!items.has(rrFingerprint(['Dokument',url])))
   put('Dokument',url,url,r[3],[r[8]||r[4],r[2]].filter(Boolean).join(' · '),{url},'pdf'+r[4])
 }
 for(const x of money){
  if(p.votes[x.id]===-1)continue
  const delta=x.actual-x.plan
  put('Investition',x.id,[x.plan,x.actual],x.year+' · '+x.title,
   'Plan '+eur(x.plan/100)+' · Ist '+eur(x.actual/100)+' · Abweichung '+(delta>0?'+':'')+eur(delta/100),
   {url:x.url+'#page='+x.page})
 }
 for(const g of plans?.(p.city,group)||[]){
  for(const [year,value] of g.values)put('Haushaltsansatz',[year,g.label],value,year+' · '+g.label,
   eur(value)+' · Gesamte Produktgruppe, keine Projektkosten',{town:g.city})
 }
 return [...items.values()]
}
function rrMonitorDiff(receipt,items,scopes,now){
 const next={since:receipt?.since||now,seen:{...receipt?.seen},scopes:{...receipt?.scopes}}
 const pending=[]
 for(const x of items){
  const old=next.seen[x.key]
  if(!old&&!next.scopes[x.scope])next.seen[x.key]=x.hash
  else if(old!==x.hash)pending.push({...x,change:old?'Geändert':'Neu'})
 }
 for(const scope of scopes)next.scopes[scope]=true
 return {next,pending}
}
function rrWatchProjects({ft,all,go,add,button,openProject}){
 const panel=document.getElementById('homeMonitor'),jump=document.getElementById('homeProjectJump')
 const prefix='rr20-watch-'
 let projects=[],docs=null,loading=false
 function forget(id){try{localStorage.removeItem(prefix+id)}catch{}}
 function render(){
  panel.replaceChildren()
  panel.hidden=!projects.length
  jump.textContent='Meine Projekte'
  if(panel.hidden||!startCases.savedItems)return
  const heading=add(panel,'h2')
  let total=0
  const scopes=new Set(['core'])
  if(docs){
   scopes.add('pdf2026')
   for(const [r] of docs)scopes.add('pdf'+r[4])
  }
  for(const p of projects){
   const key=prefix+p.id
   const signature=rrFingerprint([p.city,p.title,p.keywords,p.refs])
   const items=rrMonitorItems(p,startCases.savedItems(),rrProjects.records,all,startBudget.projectPlans,docs)
   let previous,baseline
   try{
    previous=localStorage.getItem(key)
    const parsed=JSON.parse(previous)
    if(parsed?.signature===signature)baseline=parsed
   }catch{}
   const {next,pending}=rrMonitorDiff(baseline,items,scopes,new Date().toLocaleDateString('de-DE'))
   next.signature=signature
   const row=add(panel,'div')
   const title=button(row,p.city+' · '+p.title,()=>openProject(p.id))
   title.className='homeLink'
   function persist(){
    try{
     if(localStorage.getItem(key)!==previous)throw Error()
     const value=JSON.stringify(next)
     if(previous!==value)localStorage.setItem(key,value)
     previous=value
     return true
    }catch{add(row,'p','Lesestand konnte nicht gespeichert werden. Bitte Speicher und andere geöffnete Tabs prüfen.');return false}
   }
   if(!persist())continue
   if(!pending.length){
    add(row,'small','Keine offenen Änderungen · Vergleich seit '+next.since)
    continue
   }
   total+=pending.length
   const feed=add(row,'details');feed.dataset.owner=p.id
   add(feed,'summary',pending.length+(pending.length===1?' Änderung':' Änderungen'))
   function read(entries){
    for(const entry of entries)next.seen[entry.key]=entry.hash
    if(persist()){
     render()
     const remaining=[...panel.querySelectorAll('details')].find(d=>d.dataset.owner===p.id)
     if(remaining)remaining.open=true
    }
   }
   if(pending.length>1)button(feed,'Alle im Projekt als gelesen markieren',()=>read(pending))
   for(const x of pending){
    const line=add(feed,'div')
    add(line,'small',x.change+' · '+x.type)
    add(line,'b',x.title)
    add(line,'p',x.description)
    const a=x.action
    if(a.id)button(line,'Vorgang öffnen',()=>startCases.openSaved(a.id,p.title))
    if(a.meeting)button(line,'Sitzung öffnen',()=>go(a.meeting))
    if(a.town)button(line,'Haushalt öffnen',()=>startBudget.place(a.town))
    if(/^https:\/\//.test(a.url||'')){
     const link=add(line,'a','Quelle ↗')
     link.href=a.url;link.target='_blank';link.rel='noopener noreferrer'
    }
    button(line,'Als gelesen markieren',()=>read([x]))
   }
  }
  heading.textContent='Meine Projekte · '+total+(total===1?' Änderung':' Änderungen')
  if(total)jump.textContent='Meine Projekte · '+total
  add(panel,'small','Automatischer Vergleich beim Besuch. Zuordnungen bitte prüfen. '+(docs?'PDF-Hinweise für geladene Jahrgänge.':'PDF-Index noch nicht verfügbar.'))
 }
 async function refresh(){
  if(!projects.length||loading)return
  loading=true
  try{docs=await ft.lookup({words:[]})}catch{}finally{loading=false}
  render()
 }
 for(const name of ['rr-current-loaded','rr-archive-loaded'])document.addEventListener(name,refresh)
 window.addEventListener('storage',e=>{if(e.key?.startsWith(prefix)&&projects.some(p=>prefix+p.id===e.key))render()})
 return {update(list){projects=list;render();if(!docs)refresh()},forget}
}
