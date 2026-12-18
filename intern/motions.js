// Drafts are deliberately independent of the public record and the backup.
function rrMotionAddress(town){return 'An den Vorsitz des Gemeinderats\n'+town}
function rrMotions(){
 if(!rrMotions.rows||!rrMotions.picker||rrMotions.open)return
 const picker=rrMotions.picker,rows=rrMotions.rows.filter(r=>['Haushaltsanträge','Sachanträge'].includes(r.scope)&&r.title)
 const box=document.getElementById('homeMotions')
 function add(p,tag,text){
  const n=document.createElement(tag);if(text)n.textContent=text;p.append(n);return n
 }
 function action(p,title,fn){
  const b=add(p,'button',title);b.type='button';b.onclick=fn;return b
 }
 function input(p,title,type='text'){
  const wrap=add(p,'label',title)
  const n=add(wrap,type==='select'||type==='textarea'?type:'input')
  if(n.tagName==='INPUT')n.type=type
  return n
 }
 const key='rr20-motions-v1'
 let drafts=[],dirty=false,current='',source=null,storageOK=true
 try{
  drafts=JSON.parse(localStorage.getItem(key)||'[]')
  if(!Array.isArray(drafts)||drafts.some(d=>!d||!d.data||typeof d.id!=='string'))throw Error()
 }catch{drafts=[];storageOK=false}
 add(box,'h2','Meine Anträge')
 add(box,'p','Entwürfe bleiben nach dem Speichern in diesem Browserprofil. Andere Nutzer desselben Profils können sie lesen. Es erfolgt keine Übermittlung. Eine exportierte Kopie bleibt unabhängig vom Browser erhalten.')
 const tools=add(box,'div'),list=add(box,'div'),editor=add(box,'div')
 editor.hidden=true
 const message=add(box,'p');message.setAttribute('role','status')
 const chooser=add(editor,'details')
 chooser.id='motionChooser'
 add(chooser,'summary','Vorlage suchen oder auswählen')
 const search=input(chooser,'Vorlage suchen','search')
 search.placeholder='Thema, Kommune oder Fraktion'
 const templates=[...rows].sort((a,b)=>Number(!!b.body)-Number(!!a.body)||a.title.localeCompare(b.title,'de'))
 const count=add(chooser,'small')
 count.setAttribute('role','status')
 const results=add(chooser,'div')
 results.className='motionHits'
 const nav=add(chooser,'div')
 const pageSize=6
 let offset=0
 const prev=action(nav,'Zurück',()=>{offset-=pageSize;choices();results.firstChild.focus()})
 const next=action(nav,'Weiter',()=>{offset+=pageSize;choices();results.firstChild.focus()})
 function choices(){
  const terms=search.value.toLowerCase().trim().split(/\s+/)
  const hits=templates.filter(r=>{
   const text=[r.city,r.title,r.party,r.ref,r.body,r.why].join(' ').toLowerCase()
   return terms.every(s=>text.includes(s))
  })
  count.textContent=hits.length?(offset+1)+'–'+Math.min(offset+pageSize,hits.length)+' von '+hits.length+' Vorlagen':'Keine passende Vorlage gefunden.'
  results.replaceChildren()
  for(const r of hits.slice(offset,offset+pageSize)){
   const hit=action(results,'',()=>{
    if(!discard())return
    begin(r)
    fields.author.focus({preventScroll:true})
   })
   add(hit,'small',[r.city,r.party,r.body?'Textauszug':'Prüfauftrag'].filter(Boolean).join(' · '))
   add(hit,'span',r.title)
  }
  results.scrollTop=0
  nav.hidden=hits.length<=pageSize
  prev.disabled=offset===0
  next.disabled=offset+pageSize>=hits.length
 }
 search.oninput=()=>{offset=0;choices()}
 search.onkeydown=e=>{
  if(e.key==='Escape'){chooser.open=false;chooser.querySelector('summary').focus()}
  if(e.key==='ArrowDown'&&results.firstChild){e.preventDefault();results.firstChild.focus()}
 }
 const info=add(editor,'div')
 const labels={town:'Zielkommune',date:'Datum',author:'Antragsteller oder Fraktion',address:'Anschrift und Adressat',subject:'Betreff',body:'Beschlussvorschlag',why:'Begründung',money:'Finanzielle Auswirkungen und Deckung',attachments:'Anlagen und Mitzeichnende'}
 const fields={}
 for(const [k,v] of Object.entries(labels)){
  const f=fields[k]=input(editor,v,k==='town'?'select':k==='date'?'date':['body','why','money','attachments','address'].includes(k)?'textarea':'text')
  if(k==='town')for(const o of picker.options)f.add(new Option(o.text,o.value))
  if(f.tagName==='TEXTAREA')f.rows=['body','why'].includes(k)?6:2
  if(k==='money')f.placeholder='Einmalige Kosten, Folgekosten, Haushaltsjahr und Finanzierung prüfen'
  f.oninput=()=>{dirty=true;preview()}
 }
 let previousTown='',generated=''
 fields.town.onchange=()=>{
  const town=fields.town.value
  if(fields.address.value===rrMotionAddress(previousTown))fields.address.value=rrMotionAddress(town)
  if(generated&&fields.body.value===generated){
   generated=generated.replace('in '+previousTown+' zu prüfen','in '+town+' zu prüfen')
   fields.body.value=generated
  }
  previousTown=town;dirty=true;preview()
 }
 const details=add(editor,'details');add(details,'summary','Vorschau mit Quellenvermerk')
 const text=add(details,'pre')
 const checks=add(editor,'p')
 add(editor,'p','Vor Einreichung die örtliche Geschäftsordnung prüfen. Stimmen Zuständigkeit, Frist, Form, Quorum und Unterschriften? Ortsnamen, Haushaltsjahr und Textauszüge mit dem Original abgleichen.')
 const buttons=add(editor,'div')
 function values(){return Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value.trim()]))}
 function preview(){
  const v=values()
  const missing=Object.keys(v).filter(k=>k!=='attachments'&&!v[k]).map(k=>labels[k])
  checks.textContent=missing.length?'Noch offen · '+missing.join(' · '):'Alle Kernfelder ausgefüllt. Inhalt und örtliche Vorgaben noch prüfen.'
  if(source?.town&&source.town!==v.town)checks.textContent+=' Die Vorlage stammt aus '+source.town+'. Bitte Ortsbezüge und Zuständigkeit anpassen.'
  text.textContent=['ENTWURF · '+v.town+' · '+v.date.split('-').reverse().join('.'),v.address,'Antragsteller · '+v.author,'Antrag · '+v.subject,...['body','why','money','attachments'].filter(k=>k!=='attachments'||v[k]).map(k=>labels[k]+'\n'+v[k]),'Unterschrift · ____________________',source?'Vorlage · '+(source.body?'Auszug':'Prüfauftrag zum Thema')+' · '+source.label+'\n'+source.url:''].join('\n\n')
 }
 function discard(){return !dirty||confirm('Ungespeicherte Änderungen verwerfen?')}
 function begin(r,d){
  current=d?.id||''
  source=d?.source||(r?{town:r.city,label:[r.city,r.party,r.ref,r.title].filter(Boolean).join(' · '),url:r.url||'',body:!!r.body,finance:[r.money,r.pos].filter(x=>x&&x!=='-').join(' · ')}:null)
  info.replaceChildren()
  if(source){
   add(info,'p',(source.body?'Textauszug · ':'Prüfauftrag aus dem Titel · ')+source.label)
   if(/^https:\/\//.test(source.url)){
    const a=add(info,'a','Originalantrag prüfen ↗')
    a.href=source.url;a.target='_blank';a.rel='noopener noreferrer'
   }
   if(source.finance)add(info,'p','Nur für den Ausgangsantrag · '+source.finance)
  }
  const town=r&&!editor.hidden&&fields.town.value?fields.town.value:picker.value
  const subject=r?.title||''
  const v=d?.data||{town,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date()),
   address:rrMotionAddress(town),subject,
   body:r?.body||(!r?'':'Der Gemeinderat beauftragt die Verwaltung, die Umsetzbarkeit des Vorhabens „'+subject+'“ in '+town+' zu prüfen und dem Gemeinderat Handlungsoptionen, Kosten, Finanzierung und Zeitplan zur Entscheidung vorzulegen.'),
   why:r?.why||(!r?'':'Der Antrag aus '+r.city+' gibt Anlass, die örtlichen Voraussetzungen in '+town+' zu prüfen. Für eine Entscheidung sind insbesondere Bedarf, Folgekosten und mögliche Alternativen zu klären.')}
  for(const k in fields)fields[k].value=v[k]||''
  previousTown=fields.town.value
  generated=d?.generated||(!d&&r&&!r.body?v.body:'')
  dirty=!!r;editor.hidden=false;chooser.open=!r&&!d;search.value='';offset=0;choices();preview()
  message.textContent='';editor.scrollIntoView({block:'start'})
 }
 function save(next){
  try{
   if(!storageOK||JSON.stringify(JSON.parse(localStorage.getItem(key)||'[]'))!==JSON.stringify(drafts)){
    message.textContent='Speicherstand unklar oder in anderem Tab geändert. Entwurf exportieren und Seite neu laden.';return false
   }
   localStorage.setItem(key,JSON.stringify(next));drafts=next
  }catch{message.textContent='Speichern nicht möglich. Bitte als Text exportieren.';return false}
  draw();return true
 }
 function draw(){
  list.replaceChildren()
  if(!drafts.length)add(list,'p',storageOK?'Noch keine gespeicherten Entwürfe.':'Lokaler Speicher nicht verfügbar.')
  for(const d of drafts){
   const line=add(list,'div');line.className='rrDraft'
   add(line,'b',d.data.town+' · '+(d.data.subject||'Ohne Betreff'))
   action(line,'Bearbeiten',()=>{if(discard())begin(null,d)})
   action(line,'Löschen',()=>{
    if(confirm('Diesen Entwurf dauerhaft löschen?')&&save(drafts.filter(x=>x.id!==d.id))){
     if(current===d.id){current='';dirty=false;editor.hidden=true}
     message.textContent='Entwurf gelöscht.'
    }
   })
  }
 }
 action(buttons,'Entwurf speichern',()=>{
  const id=current||crypto.randomUUID()
  if(save([{id,source,generated,data:values()},...drafts.filter(d=>d.id!==id)])){
   current=id;dirty=false;message.textContent='Entwurf lokal gespeichert.'
  }
 })
 action(buttons,'Als Text exportieren',()=>{
  preview()
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text.textContent],{type:'text/plain;charset=utf-8'}))
  a.download='Antrag-Entwurf.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 })
 action(buttons,'Schließen',()=>{if(discard()){dirty=false;editor.hidden=true;message.textContent=''}})
 action(tools,'Antrag erstellen',()=>{if(discard())begin()})
 rrMotions.open=r=>{
  if(!discard())return
  document.getElementById('homeTab').click();begin(r)
 }
 document.getElementById('homeMotionJump').onclick=()=>box.scrollIntoView({block:'start'})
 draw()
}
