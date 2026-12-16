'use strict'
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
 if(!words.length)words=original
 const sets=words.map(t=>{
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

 const key=r=>JSON.stringify(r.slice(0,6))
 const live=new Map(data.filter(r=>r[4]===2026).map(r=>[key(r),r]))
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
  line(['Kommune','Vorgänge 2026','Mit Volltext','PDFs','Ohne Text','Abruf offen'])
  for(const [name,v] of Object.entries(meta.cities).sort(([a],[b])=>a.localeCompare(b,'de')))line([name,v.rows,v.covered,v.docs,v.empty||0,v.missing||0])
  coverage.textContent=format(meta.covered)+' von '+format(meta.rows)+' regulären Vorgängen des Indexstands haben lesbare Dokumente. '+format(meta.sparse)+' Seiten enthalten weniger als 50 Zeichen. '+format(meta.ocr||0)+' Dokumente wurden durch Texterkennung (OCR) erschlossen. Bei Scans können Fehler und Lücken bleiben. Mehrere Vorgänge können dasselbe PDF enthalten. „Abruf offen“ zählt Dateilinks ohne auswertbaren Abruf.'
 }
 async function start(){
  try{
   meta=await (await request('./ft/status.json','no-store')).json()
   if(meta.version!==1||meta.year!==2026)throw Error('Indexformat')
   const [refs,entries]=await file(meta.records)
   records=refs.map(r=>live.get(JSON.stringify(r)))
   docs=entries
   docs.forEach(([ids,name,url],id)=>{
    if(!safeLink(url))throw Error('Quelle')
    for(const n of ids){
     const r=records[n];if(!r)continue
     if(!access.has(r))access.set(r,[])
     access.get(r).push(id)
    }
   })
   for(const r of access.keys()){r[6]=r[7]=""}
   report()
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
 async function find(terms,g,plan,independent=false){
  dictionary??=await file(meta.vocabulary)
  if(!independent&&g!==generation)return
  const seen=new Set(),blocks=new Map(),found=terms.map(()=>new Map())
  let b=0
  for(let i=0;i<dictionary.length;i++){
   if(i>=meta.bounds[b])b++
   const word=dictionary[i]
   for(let j=0;j<terms.length;j++){
    const t=terms[j]
    if(plan.sets[j].some(v=>v.length===2?word===v:word.includes(v))){
     seen.add(j)
     if(!blocks.has(b))blocks.set(b,[])
     blocks.get(b).push([j,i-(meta.bounds[b-1]||0),word])
    }
   }
  }
  if(seen.size!==terms.length){
   plan.notes.push('Im gefilterten PDF-Index nicht enthalten: '+terms.filter((t,j)=>!seen.has(j)).join(', ')+'. Das schließt Fundstellen im Original nicht aus.')
   return
  }
  const queue=[...blocks]
  async function worker(){
   while(queue.length&&(independent||g===generation)){
    const [id,which]=queue.pop(),part=await file(meta.blocks[id])
    if(!independent&&g!==generation)return
    for(const [j,offset,word] of which)for(const code of part[offset]){
     const doc=Math.floor(code/65536)
     if(!independent&&!right(doc))continue
     if(!found[j].has(doc))found[j].set(doc,new Set())
     found[j].get(doc).add(code%65536)
    }
   }
  }
  await Promise.all(Array.from({length:5},worker))
  if(!independent&&g!==generation)return
  const results=new Map()
  for(const [id,pages] of found[0]){
   if(!found.every(f=>f.has(id)))continue
   const shared=[...pages].filter(n=>found.every(f=>f.get(id).has(n)))
   const list=[...new Set([...shared,...found.flatMap(f=>[...f.get(id)])])]
   for(const n of docs[id][0]){
    const r=records[n];if(!r)continue
    if(!results.has(r))results.set(r,[])
    results.get(r).push([id,list,shared.length,found.length])
   }
  }
  if(independent)return results
  hits=results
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
   const spans=document.createElement('span');spans.className='pageLinks'
   if(pages.length){
    spans.append(terms>1?(common?'Alle Suchbegriffe auf grün markierten Seiten · ':'Suchbegriffe auf getrennten Seiten · '):'Direkt zu Seite ')

    function morePages(first){
     for(const n of pages.slice(first,first+8)){
      const l=document.createElement('a');l.href=url.split('#')[0]+'#page='+n;l.target='_blank';l.rel='noopener noreferrer';l.textContent=String(n);l.title='Seite '+n+' im Original öffnen';if(terms>1&&pages.indexOf(n)<common){l.style.background='#105d55';l.style.color='white';l.title+=' · alle Suchbegriffe'}spans.append(l)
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
  return [...(result||[])].map(([row,links])=>[row,links.map(([id,pages,shared])=>[docs[id][2],pages,shared])])
 }
 return {lookup,pdfCount,start,run,matches,decorate,reset,tally,waiting:()=>pending||error}
}
