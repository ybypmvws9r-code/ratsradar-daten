'use strict'
// Old indexes omit the meeting date. Only share a document across dates
// when the actual document URL is the same on those agenda items.
function rrDatedLinks(data){
 const groups=new Map()
 for(const row of data){
  const key=JSON.stringify(row.slice(0,6))
  if(!groups.has(key))groups.set(key,new Map())
  groups.get(key).set(row[8]||'',row)
 }
 return (refs,entries)=>{
  const candidates=refs.map(ref=>{
   const days=groups.get(JSON.stringify(ref.slice(0,6)))
   if(!days)return []
   return ref[8]?[days.get(ref[8])].filter(Boolean):[...days.values()]
  })
  return entries.map(([ids,,url])=>{
   const matches=new Set()
   for(const i of ids)for(const r of candidates[i])
    if(candidates[i].length===1||r[5]===url)matches.add(r)
   return [...matches]
  })
 }
}

const rrStops=new Set('der die das den dem des ein eine einer einem einen eines und oder in im an am zu zur zum mit für von vom aus über auf bei durch ohne'.split(' '))
const rrGroups=[
 ['grabstein','grabsteine','grabsteinen','grabmal','grabmale','grabmalen','grabmäler','grabmälern'],
 ['kreisumlage','kreisumlagen'],['haushaltsantrag','haushaltsanträge','haushaltsanträgen'],
 ['antrag','anträge','anträgen'],['kindergarten','kindergärten'],['schule','schulen'],
 ['radweg','radwege','radwegen'],['spielplatz','spielplätze','spielplätzen'],
 ['kita','kitas','kindertagesstätte','kindertagesstätten'],['strasse','strassen'],
 ['wohnraum','wohnräume'],['bürgerbus','bürgerbusse'],['gebühr','gebühren'],
 ['hebesatz','hebesätze','hebesätzen'],['feuerwehr','feuerwehren'],['baum','bäume','bäumen']
]
const rrNorm=s=>s.normalize('NFKC').toLowerCase().replace(/ß/g,'ss')
function rrPlan(s){
 const original=[...new Set(rrNorm(s).match(/[a-zäöü0-9]+/g)||[])]
 const expand=document.getElementById('rrExpand').checked
 let words=expand?original.filter(t=>!rrStops.has(t)):original
 if(expand&&/^\s*wie\s+hoch\s+(sind|ist|waren|war)\s/i.test(s)){
  words=words.filter(t=>!['wie','hoch','sind','ist','waren','war','vergleich'].includes(t))
 }
 if(!words.length)words=original
 const sets=words.map(t=>{
  if(expand&&/^abwassergeb(ü|ue)hr(en)?$/.test(t))
   return ['abwassergebühr','abwassergebuehr','schmutzwassergebühr','niederschlagswassergebühr','regenwassergebühr']
  const group=expand&&rrGroups.find(g=>g.includes(t))
  return group||[t]
 })
 const ignored=original.filter(t=>!words.includes(t))
 const notes=[]
 if(ignored.length)notes.push('Ausgelassen: '+ignored.join(', ')+'.')
 if(sets.some(a=>a.length>1))notes.push('Wortvarianten berücksichtigt.')
 return {words,sets,notes}
}
function rrMetadata(plan,raw,text){
 const v=rrNorm(text)
 if(!plan.words.length||/[0-9]/.test(raw))return rrNorm(raw).trim().split(/\s+/).every(t=>v.includes(t))
 return plan.sets.every(g=>g.some(t=>v.includes(t)))
}

function fullText(data,el,rerender){
 const msg=el('ftState'),mode=el('where'),coverage=el('ftCoverage'),cache=new Map()
 const format=n=>n.toLocaleString('de-DE')
 let meta,docs,records,dictionary,query='',generation=0,timer,hits=new Map(),access=new Map(),error=false,pending=false

 const resolve=rrDatedLinks(data)
 const tokens=s=>s.normalize('NFKC').toLowerCase().replace(/ß/g,'ss').match(/[a-zäöü0-9]+/g)||[]
 function file(name){
  if(!/^(records|terms|hits|text)-[a-f0-9]{16}\.bin$/.test(name))throw Error('Dateiname')
  if(cache.has(name))return cache.get(name)
  const promise=request('./ft/'+name).then(async r=>{
   const bytes=await r.arrayBuffer()
   const hash=await crypto.subtle.digest('SHA-256',bytes)
   if(!name.endsWith([...new Uint8Array(hash).slice(0,8)].map(x=>x.toString(16).padStart(2,'0')).join('')+'.bin'))throw Error('Indexversion')
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
   return new Response(stream).json()
  }).catch(e=>{cache.delete(name);throw e})
  if(cache.size>=36)cache.delete(cache.keys().next().value)
  cache.set(name,promise);return promise
 }
 function report(){
  const stamp=new Date(meta.stamp).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Berlin'})
  el('ftSummary').textContent=format(meta.docs)+' PDFs · '+format(meta.pages)+' Seiten · Stand '+stamp+' Uhr'
  if(meta.terms)coverage.textContent+=' '+format(meta.terms)+' unterschiedliche Wörter. '+format(meta.excluded||0)+' PDF-Links vorsorglich von der Indexierung ausgenommen.'
  const table=el('ftTable')
  table.replaceChildren()
  function line(vals){
   const tr=table.insertRow()
   for(const v of vals)tr.insertCell().textContent=typeof v==='number'?format(v):v
  }
  line(['Kommune','Vorgänge ab 2026','Mit Volltext','PDFs','Ohne Text','Abruf offen'])
  for(const [name,v] of Object.entries(meta.cities).sort(([a],[b])=>a.localeCompare(b,'de')))line([name,v.rows,v.covered,v.docs,v.empty||0,v.missing||0])
  coverage.textContent=format(meta.covered)+' von '+format(meta.rows)+' regulären Vorgängen des Indexstands haben lesbare Dokumente. '+format(meta.sparse)+' Seiten enthalten weniger als 50 Zeichen. '+format(meta.ocr||0)+' Dokumente wurden durch Texterkennung (OCR) erschlossen. Bei Scans können Fehler und Lücken bleiben. Mehrere Vorgänge können dasselbe PDF enthalten. „Abruf offen“ zählt Dateilinks ohne auswertbaren Abruf.'
 }
 async function start(){
  try{
   meta=await (await request('./ft/status.json','no-store')).json()
   if(meta.version!==1||meta.year!==2026)throw Error('Indexformat')
   const [refs,entries]=await file(meta.records)
   records=resolve(refs,entries)
   docs=entries
   docs.forEach(([ids,name,url],id)=>{
    if(!safeLink(url))throw Error('Quelle')
    for(const r of records[id]){
     if(!access.has(r))access.set(r,[])
     access.get(r).push(id)
    }
   })
   for(const r of access.keys()){r[6]=r[7]=""}
   report();archivePanel();document.dispatchEvent(new CustomEvent("rr-current-loaded",{detail:access}))
   if(access.size<meta.covered)coverage.textContent+=' Der aktuelle Metadatenstand weicht ab. '+format(access.size)+' Vorgänge lassen sich noch zuordnen.'
   run()
  }catch(e){
   console.error(e);mode.value='meta';mode.disabled=true;el('ftType').disabled=true
   el('ftSummary').textContent='PDF-Index nicht erreichbar'
   msg.textContent='Nur die bisherige Suche ist verfügbar. Bitte später neu laden.';rerender()
  }
 }
 function typeOf(name){
  if(/anlage|gutachten|anhang/i.test(name))return 'Anlagen und Gutachten'
  if(/vorlage|antrag/i.test(name))return 'Vorlagen und Anträge'
  if(/beschluss|niederschrift|protokoll/i.test(name))return 'Beschlüsse und Protokolle'
  return 'Weitere Unterlagen'
 }
 function right(id){return !el('ftType').value||typeOf(docs[id][1])===el('ftType').value}
 // A year is attached only after authentication and complete record validation.
 const years15=new Map(),loading15=new Map(),controls15=new Map()
 const archives=typeof rrArchive15==='undefined'?[]:rrArchive15
 const yearInfo=y=>archives.find(a=>a.year===Number(y))
 const yearLabel=()=>['ab 2026',...[...years15.keys()].sort().reverse()].join(' · ')
 async function openYear(a){
  const res=await fetch('./archiv-'+a.digest+'.bin',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(120000)})
  if(!res.ok)throw Error('Archiv fehlt')
  const body=new Uint8Array(await res.arrayBuffer())
  if(body.length!==a.size)throw Error('Unvollständiges Archiv')
  const key15=await crypto.subtle.importKey('raw',Uint8Array.from(atob(a.key),c=>c.charCodeAt(0)),'AES-GCM',false,['decrypt'])
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:body.subarray(0,12),additionalData:new TextEncoder().encode('RatsRadar-Archiv-'+a.year+'-v1')},key15,body.subarray(12))
  const end=4+new DataView(raw).getUint32(0)
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,end-4)))
  if(info.version!==1||info.year!==a.year)throw Error('Archivformat')
  async function read(name){
   const [start,stop]=info.offsets[name]
   const bytes=new Uint8Array(raw,end+start,stop-start)
   return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  }
  const [refs,entries]=await read(info.records)
  const rows=resolve(refs,entries)
  if(!rows.some(rs=>rs.length)||entries.some(d=>!safeLink(d[2])||d[4])||refs.some(r=>r[4]!==a.year))throw Error('Quellenzuordnung')
  const words=await read(info.vocabulary)
  const offset=docs.length
  for(const entry of entries){
   const id=docs.push(entry)-1
   for(const r of rows[id-offset]){
    if(!access.has(r))access.set(r,[])
    access.get(r).push(id)
   }
  }
  years15.set(a.year,{info,rows,words,read,offset})
  document.dispatchEvent(new CustomEvent('rr-archive-loaded',{detail:{year:a.year}}))
  return new Set(rows.flat()).size
 }
 async function includeYear(y){
  const a=yearInfo(y)
  if(!a||years15.has(a.year))return
  if(loading15.has(a.year))return loading15.get(a.year)
  const [btn,state]=controls15.get(a.year)
  btn.disabled=true;state.textContent='Wird geladen …'
  const task=openYear(a).then(count=>{
   btn.textContent=a.year+' aktiv'
   el('rrHistory').querySelector('summary').textContent='PDF-Archiv 2022–2025 · aktiv '+[...years15.keys()].sort().reverse().join(', ')
   state.textContent=format(count)+' von '+format(a.rows)+' Vorgängen mit Volltext · '+format(a.docs)+' PDFs'
   run()
  }).catch(err=>{
   btn.disabled=false;state.textContent='Laden fehlgeschlagen. Erneut versuchen oder Titel durchsuchen.'
   throw err
  }).finally(()=>loading15.delete(a.year))
  loading15.set(a.year,task)
  return task
 }
 function archivePanel(){
  const target=el('rrHistory')
  if(!target)return
  const head=document.createElement('summary')
  head.textContent='PDF-Archiv 2022–2025 · '+archives.length+' von 4 Jahrgängen verfügbar'
  target.append(head)
  const help=document.createElement('p')
  help.textContent='Titel sind für alle Jahre verfügbar. Mit der Jahresauswahl oder einem Klick lädst du den jeweiligen PDF-Index für diesen Tab. Das Jahr bezeichnet den Vorgang.'
  target.append(help)
  for(const y of [2025,2024,2023,2022]){
   const a=yearInfo(y),line=document.createElement('div'),btn=document.createElement('button'),state=document.createElement('span')
   line.className='rrArchiveRow'
   btn.type='button';btn.disabled=!a
   btn.textContent=a?y+' laden':String(y)
   state.setAttribute('role','status')
   state.textContent=a?format(a.covered)+' von '+format(a.rows)+' Vorgängen mit Volltext · '+format(a.docs)+' PDFs · '+(a.size/1e6).toFixed(1).replace('.',',')+' MB · Stand '+a.stamp.slice(0,10).split('-').reverse().join('.'):'Bisher nur Titel und Metadaten'
   controls15.set(y,[btn,state])
   btn.onclick=()=>includeYear(y).catch(()=>{})
   line.append(btn,state);target.append(line)
  }
  el('year').addEventListener('change',()=>{
   const y=Number(el('year').value)
   if(y&&y<2026){
    target.open=true
    if(mode.value!=='meta')includeYear(y).catch(()=>{})
   }
  })
 }
 async function find(terms,g,plan,independent=false){
  const results=new Map(),seen=new Set()
  const indexes=[...years15.values()]
  dictionary??=await file(meta.vocabulary)
  for(const source of [{info:meta,rows:records,words:dictionary,read:file,offset:0},...indexes]){
   if(!independent&&g!==generation)return
   await scan(source,terms,g,plan,independent,results,seen)
  }
  if(seen.size!==terms.length)plan.notes.push('In den aktiven PDF-Jahrgängen nicht gefunden · '+terms.filter((t,j)=>!seen.has(j)).join(', ')+'. Bitte bei Bedarf das PDF-Archiv erweitern.')
  if(independent)return results
  if(g===generation)hits=results
 }
 async function scan({info:meta,rows:records,words:dictionary,read:file,offset:base},terms,g,plan,independent,results,seen){
  const localSeen=new Set(),blocks=new Map(),found=terms.map(()=>new Map())
  let b=0
  for(let i=0;i<dictionary.length;i++){
   if(i>=meta.bounds[b])b++
   const word=dictionary[i]
   for(let j=0;j<terms.length;j++){
    const t=terms[j]
    if(plan.sets[j].some(v=>v.length===2?word===v:word.includes(v))){
     seen.add(j);localSeen.add(j)
     if(!blocks.has(b))blocks.set(b,[])
     blocks.get(b).push([j,i-(meta.bounds[b-1]||0),word])
    }
   }
  }
  if(localSeen.size!==terms.length)return
  const queue=[...blocks]
  async function worker(){
   while(queue.length&&(independent||g===generation)){
    const [id,which]=queue.pop(),part=await file(meta.blocks[id])
    if(!independent&&g!==generation)return
    for(const [j,offset,word] of which)for(const code of part[offset]){
     const doc=base+Math.floor(code/65536)
     if(!independent&&!right(doc))continue
     if(!found[j].has(doc))found[j].set(doc,new Set())
     found[j].get(doc).add(code%65536)
    }
   }
  }
  await Promise.all(Array.from({length:5},worker))
  if(!independent&&g!==generation)return
  for(const [id,pages] of found[0]){
   if(!found.every(f=>f.has(id)))continue
   const shared=[...pages].filter(n=>found.every(f=>f.get(id).has(n)))
   const list=[...new Set(found.flatMap(f=>[...f.get(id)]))].sort((a,b)=>a-b)
   for(const r of records[id-base]){
    if(!results.has(r))results.set(r,[])
    results.get(r).push([id,list,new Set(shared),found.length])
   }
  }
 }
 function run(){
  clearTimeout(timer);const g=++generation
  query=el('q').value.trim();hits=new Map();error=false;pending=false
  if(!docs){rerender();return}
  const plan=rrPlan(query)
  msg.textContent=plan.notes.join(' ')
  if(mode.value==='meta'||!query){
   rerender();return
  }
  const terms=plan.words
  if(!terms.length||terms.some(t=>t.length<2||/[0-9]/.test(t))){
   msg.textContent='PDF-Suche nur mit Wörtern ab zwei Buchstaben. Zahlen und Aktenzeichen bitte in den Metadaten suchen.'
   rerender();return
  }
  pending=true;msg.textContent=dictionary?'PDF-Fundstellen werden gesucht …':'PDF-Index wird geöffnet. Der erste Abruf kann etwas dauern …';rerender()
  timer=setTimeout(async()=>{
   try{await find(terms,g,plan)}catch(e){if(g===generation){console.error(e);error=true}}
   if(g!==generation)return
   pending=false
   msg.textContent=error?'PDF-Index nicht verfügbar. Metadaten bleiben durchsuchbar. Suche ändern oder Seite neu laden.':plan.notes.join(' ')
   rerender()
  },300)
 }
 function matches(r,metadata){
  if(mode.value==='meta')return metadata
  const found=query?hits.has(r):access.get(r)?.some(right)
  const legacy=r[4]===2026&&!access.has(r)&&r[6]&&!el('ftType').value&&(!query||query.toLowerCase().split(/\s+/).every(t=>r[6].toLowerCase().includes(t)))
  return !!(found||legacy||mode.value==='all'&&metadata&&!el('ftType').value)
 }
 function decorate(card,r){
  if(mode.value==='meta')return
  const list=query?hits.get(r):access.get(r)?.filter(right).map(id=>[id,[]])
  if(!list?.length)return
  const box=document.createElement('div');box.className='sources'
  const label=document.createElement('div')
  label.textContent=query?'Im Volltext · '+list.length+(list.length===1?' PDF':' PDFs'):list.length+(list.length===1?' lesbares PDF':' lesbare PDFs')
  box.append(label)
  function show(parent,[id,pages,common,terms]){
   const [,name,url,total,chunk]=docs[id]
   const row=document.createElement('div');row.className='pdfRow'
   const a=document.createElement('a');a.textContent=(name||'Original-PDF')+' ↗';a.href=pages.length?url.split('#')[0]+'#page='+pages[0]:url;a.target='_blank';a.rel='noopener noreferrer'
   row.append(a)
   if(typeof rrMark==='function')rrMark(row,rrDocument(r,name,url))
   const spans=document.createElement('span');spans.className='pageLinks'
   if(pages.length){
    spans.append(terms>1?(common.size?'Alle Suchbegriffe auf grün markierten Seiten · ':'Suchbegriffe auf getrennten Seiten · '):'Direkt zu Seite ')

    function morePages(first){
     for(const n of pages.slice(first,first+8)){
      const l=document.createElement('a');l.href=url.split('#')[0]+'#page='+n;l.target='_blank';l.rel='noopener noreferrer';l.textContent=String(n);l.title='Seite '+n+' im Original öffnen';if(terms>1&&common.has(n)){l.style.background='#105d55';l.style.color='white';l.title+=' · alle Suchbegriffe'}spans.append(l)
     }
     if(pages.length>first+8){
      const expand=document.createElement('button');expand.textContent='+'+(pages.length-first-8)
      expand.onclick=()=>{expand.remove();morePages(first+8)}
      spans.append(expand)
     }
    }
    morePages(0)
   }else spans.textContent=total+(total===1?' Seite':' Seiten')
   row.append(spans)
   if(pages.length&&chunk){
    const btn=document.createElement('button');btn.textContent='Textstelle anzeigen'
    const note=document.createElement('div');note.className='quotation';note.hidden=true
    const terms=tokens(query)
    btn.onclick=async()=>{
     if(!note.hidden){note.hidden=true;btn.textContent='Textstelle anzeigen';return}
     btn.disabled=true
     try{
      const text=(await file(chunk))[pages[0]-1]
      const re=new RegExp(terms.map(t=>t.replace(/ss/g,'(?:ss|ß)')).join('|'),'ig')
      const start=Math.max(0,text.search(re)-80)
      const excerpt=text.slice(start,start+260)
      note.replaceChildren('S. '+pages[0]+' · '+(start?'… ':''))
      let cursor=0
      for(const match of excerpt.matchAll(re)){
       const mark=document.createElement('mark');mark.textContent=match[0]
       note.append(excerpt.slice(cursor,match.index),mark);cursor=match.index+match[0].length
      }
      note.append(excerpt.slice(cursor)+(start+260<text.length?' …':''))
     }catch{note.textContent='Auszug nicht abrufbar. Bitte das Original öffnen.'}
     note.hidden=false;btn.disabled=false;btn.textContent='Textstelle schließen'
    }
    row.append(btn,note)
   }
   parent.append(row)
  }
  show(box,list[0])
  if(list.length>1){
   const more=document.createElement('details'),summary=document.createElement('summary')
   summary.textContent='Weitere PDFs ('+(list.length-1)+')';more.append(summary)
   for(const item of list.slice(1))show(more,item)
   box.append(more)
  }
  if(query)card.querySelector('h2').after(box);else card.lastChild.before(box)
 }
 function reset(){el('rrExpand').checked=true;mode.value='all';el('ftType').value='';run()}
 el('rrExpand').onchange=run
 el('ftType').onchange=()=>{if(el('ftType').value)mode.value='pdf';run()}
 mode.onchange=()=>{if(mode.value!=='pdf')el('ftType').value='';run()}
 function tally(rows){
  if(mode.value==='meta'||!query||pending||error||!docs)return ''
  const unique=new Set()
  for(const row of rows)for(const [id] of hits.get(row)||[])unique.add(id)
  return unique.size?' · '+format(unique.size)+' PDF'+(unique.size===1?'':'s')+' mit Fundstellen':''
 }
 function pdfCount(rows){
 if(mode.value==='meta'||!query||pending||error||!docs)return '–'
 return new Set(rows.flatMap(r=>(hits.get(r)||[]).map(h=>h[0]))).size
 }
 async function lookup(plan){
  if(!docs)throw Error('Index fehlt')
  if(!plan.words.length)return [...access].map(([r,ids])=>[r,ids.map(id=>[docs[id][2],[],0])])
  const result=await find(plan.words,0,plan,true)
  return [...(result||[])].map(([row,links])=>[row,links.map(([id,pages,shared])=>[docs[id][2],pages,shared.size])])
 }
 function savedDocuments(ids){
  const found=[]
  for(const [row,links] of access)for(const id of links){
   const [,name,url]=docs[id],item=rrDocument(row,name,url)
   if(ids.has(item.id))found.push(item)
  }
  return found
 }
 function attachments(row){
  return (access.get(row)||[]).map(id=>({title:docs[id][1],url:docs[id][2]}))
 }
 return {attachments,savedDocuments,yearInfo,includeYear,yearLabel,lookup,pdfCount,start,run,matches,decorate,reset,tally,waiting:()=>pending||error}
}
