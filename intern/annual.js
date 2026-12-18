// Each record uses one year's own Ergebnisrechnung for both columns.
function setupAnnual(root,by,debtView){
 const records=/*ANNUAL*/{}
 rrProjects.records=records
 const tab=by('hhAnnual'),panel=by('hhAnnualPanel'),hero=root.querySelector('.heroH>div')
 const names=Object.keys(records).sort((a,b)=>a.localeCompare(b,'de'))
 const metrics=['Ordentliche Erträge','Ordentliche Aufwendungen','Ordentliches Ergebnis']
 const years=[...new Set(Object.values(records).flat().map(r=>r.year))].sort((a,b)=>b-a)
 const money=cents=>(cents/100).toLocaleString('de-DE',{minimumFractionDigits:cents%100?2:0,maximumFractionDigits:2})+' €'
 const add=(parent,tag,text,cls)=>{
  const e=document.createElement(tag)
  if(text!=null)e.textContent=text
  if(cls)e.className=cls
  parent.append(e)
  return e
 }
 const analysis=document.createElement('button')
 analysis.id='hhAnalysis'
 analysis.textContent='Haushaltsanalyse'
 analysis.setAttribute('aria-pressed','false')
 tab.after(analysis)
 const investmentTab=document.createElement('button')
 investmentTab.id='hhInvestment'
 investmentTab.textContent='Investitionen'
 investmentTab.setAttribute('aria-pressed','false')
 analysis.after(investmentTab)
 let analysing=false,investing=false
 const signed=v=>(v>0?'+':'')+money(v)
 const grid=add(panel,'div',null,'gridH')
 function filter(title,id,options){
  const select=add(add(grid,'label',title),'select')
  select.id=id
  for(const [key,text] of options)select.add(new Option(text,key))
  select.onchange=render
  return select
 }
 const town=filter('Kommune','jaCity',[['','Alle verfügbaren Kommunen'],...names.map(n=>[n,n])])
 const year=filter('Abschlussjahr','jaYear',[['','Alle Jahre'],...years.map(y=>[y,y])])
 const metric=filter('Kennzahl','jaMetric',metrics.map((m,i)=>[i,m]))
 metric.value='1'
 const scope=filter('Auswahl','jaScope',[['series','Mindestens drei vergleichbare Jahre'],['deficit','Davon mindestens zwei Defizitjahre'],['all','Alle Abschlüsse']])
 town.onchange=()=>{scope.disabled=!!town.value;render()}
 const reset=add(grid,'button','Zurücksetzen')
 reset.className='jaReset'
 reset.onclick=()=>{town.value=year.value='';metric.value='1';scope.disabled=false;scope.value='series';render()}
 const hint=add(panel,'p',null,'warnH')
 const info=add(panel,'details',null,'hhSources')
 add(info,'summary','Datenabdeckung und Vergleichsgrundlage')
 add(info,'p',years.map(y=>y+' · '+names.filter(n=>records[n].some(r=>r.year===y)).length+' Kommunen').join(' / '))
 add(info,'p','Beide Werte stammen aus dem Jahresabschluss des Kernhaushalts. Ein fortgeschriebener Ansatz enthält Änderungen gegenüber der ursprünglichen Planung. Eigenbetriebe und Zweckverbände sind ausgeschlossen. Fehlende Abschlüsse bleiben offen. Die verfügbaren Kommunen wechseln je Jahr.')
 add(info,'p','Aufwendungen enthalten auch Abschreibungen. Das ordentliche Ergebnis ist die Differenz aus Erträgen und Aufwendungen. Rundungen im Original können bis zu einem Euro ausmachen. Die Unterlagen belegen die Zahlen, der formale Feststellungsbeschluss wurde nicht für alle Abschlüsse geprüft.')
 const method=add(info,'p','Die Übersicht zählt verfügbare Jahre mit gleicher Planbasis. Lücken werden ausgelassen. Ein Defizit ist ein negatives Ist-Ergebnis. Wiederholte Defizite allein belegen kein strukturelles Problem. Die Abweichung zeigt weder die Ursache noch die Qualität der Planung.')
 const investmentInfo=add(info,'p','Grundlage ist die Finanzrechnung des Kernhaushalts. Tilgungen und andere Finanzierungsvorgänge sind aus der Quote ausgeschlossen. Übertragene Mittel oder Nachträge können zu Werten über 100 % führen. Ein niedriger Wert allein belegt keine Verzögerung. Maßgeblich ist der jeweils ausgewiesene Ansatz.')
 const status=add(panel,'strong')
 status.setAttribute('role','status')
 const cards=add(panel,'div',null,'hhCards')
 function renderAnalysis(){
  hint.textContent='Die Balken zeigen, wie stark das ordentliche Ergebnis vom Plan abweicht. Links liegt es unter Plan, rechts darüber. Die Skala gilt jeweils für eine Kommune.'
  cards.replaceChildren()
  let places=0,total=0
  for(const city of names){
   if(town.value&&town.value!==city)continue
   const rows=[...records[city]].sort((a,b)=>a.year-b.year)
   const comparable=rows.length>=3&&rows.every(r=>r.updated===rows[0].updated)
   const delta=r=>r.actual[2]-r.plan[2]
   const deficits=rows.filter(r=>r.actual[2]<0).length
   const above=rows.filter(r=>delta(r)>0).length
   const below=rows.filter(r=>delta(r)<0).length
   if(!town.value&&((scope.value==='series'&&!comparable)||(scope.value==='deficit'&&(!comparable||deficits<2))))continue
   places++
   total+=rows.length
   const card=add(cards,'article',null,'rowH')
   add(add(card,'div',null,'lineH'),'b',city)
   if(rows.some(r=>r.investment)){
    const jump=add(card,'button','Investitionen vergleichen →','jaReset')
    jump.onclick=()=>{
     town.value=city
     year.value=''
     investmentTab.click()
     panel.scrollIntoView()
    }
   }
   if(comparable){
    const same=rows.length-above-below
    add(card,'p',above+'× über Plan · '+below+'× unter Plan'+(same?' · '+same+'× im Plan':'')+' · '+deficits+' von '+rows.length+' Jahren mit Defizit')
   }else add(card,'p',rows.length<3?'Weniger als drei Abschlüsse. Nur Einzeljahre ausgewiesen.':'Unterschiedliche Planansätze. Nur Einzeljahre ausgewiesen.')
   const max=Math.max(1,...rows.map(r=>Math.abs(delta(r))))
   for(const r of rows){
    const d=delta(r),item=add(card,'div',null,'jaPeriod')
    const line=add(item,'div',null,'lineH')
    add(line,'b',String(r.year))
    add(line,'strong','Abweichung '+signed(d))
    const track=add(item,'div',null,'jaAxis')
    track.setAttribute('aria-hidden','true')
    const bar=add(track,'i')
    bar.style.width=50*Math.abs(d)/max+'%'
    bar.style.left=(d<0?50+50*d/max:50)+'%'
    if(d<0)bar.className='jaBelow'
    const values=add(item,'div',null,'lineH')
    add(values,'small','Plan '+money(r.plan[2]))
    add(values,'strong','Ist '+money(r.actual[2]))
    const detail=add(item,'details',null,'hhSources')
    add(detail,'summary','Wie ergibt sich die Abweichung?')
    add(detail,'p',(r.updated?'Fortgeschriebener Ansatz':'Planansatz')+' · '+(r.scan?'Geprüfter Scan':'Ergebnisrechnung'))
    const effects=[r.actual[0]-r.plan[0],r.plan[1]-r.actual[1]]
    for(const [i,label] of ['Erträge','Aufwendungen','Ergebnis'].entries()){
     const row=add(detail,'div',null,'lineH')
     const link=add(row,'a',label+' · PDF S. '+r.pages[i]+' ↗')
     link.href=r.url+'#page='+r.pages[i]
     link.target='_blank'
     link.rel='noopener noreferrer'
     add(row,'strong',signed(i===2?d:effects[i]))
    }
    add(detail,'p','Mehrerträge und geringere Aufwendungen verbessern das Ergebnis. Mindererträge und höhere Aufwendungen verschlechtern es.')
    const residual=d-effects[0]-effects[1]
    if(residual)add(detail,'small','Rundungsdifferenz im Abschluss '+signed(residual))
   }
  }
  status.textContent=places?places+(places===1?' Kommune':' Kommunen')+' · '+total+(total===1?' Abschluss':' Abschlüsse'):'Keine Kommune erfüllt diese Auswahl.'
 }
 function investmentRanges(card,rows,percent){
  if(year.value)return
  const windows=[]
  for(let size=4;size>=2;size--){
   for(let i=0;i+size<=rows.length;i++){
    const group=rows.slice(i,i+size)
    if(group.every((r,j)=>r.year===group[0].year-j&&r.investment.updated===group[0].investment.updated))windows.push(group)
   }
  }
  if(!windows.length){
   add(card,'small','Für den Mehrjahresvergleich fehlen aufeinanderfolgende Abschlüsse mit gleicher Ansatzart.')
   return
  }
  const label=add(card,'label','Planumsetzung über mehrere Jahre')
  const select=add(label,'select')
  for(const group of windows)select.add(new Option(group.at(-1).year+'–'+group[0].year))
  const result=add(card,'p')
  result.setAttribute('aria-live','polite')
  select.onchange=()=>{
   const sum=k=>windows[select.selectedIndex].reduce((s,r)=>s+r.investment[k],0)
   const plan=sum('plan'),actual=sum('actual')
   result.replaceChildren()
   add(result,'strong',percent(actual,plan))
   result.append(' · '+money(actual)+' ausgezahlt · '+money(plan)+' geplant')
  }
  select.onchange()
 }
 function projectDetails(item,city,r){
  const {projects=[],note,categoryOnly}=r.investment
  const panel=add(item,'details',null,'hhSources')
  add(panel,'summary',categoryOnly?'Auszahlungsart und Vorgänge':projects.length?'Investitionsmaßnahmen und Vorgänge':'Erläuterungen und Vorgänge')
  function source(parent,page){
   const link=add(parent,'a','Abschluss '+r.year+' · PDF S. '+page+' ↗')
   link.href=r.url+'#page='+page
   link.target='_blank'
   link.rel='noopener noreferrer'
  }
  const terms=new Set()
  function search(parent,term){
   if(terms.has(term))return
   terms.add(term)
   const button=add(parent,'button','Vorgänge zu „'+term+'“ suchen →','jaReset')
   button.type='button'
   button.onclick=()=>{
    const back=by('hhTab')
    by('caseTab').click()
    const menu=by('caseCity'),q=by('caseQ')
    const match=[...menu.options].find(o=>o.value===city)||[...menu.options].find(o=>['Neuhausen','Weilheim','Kirchheim','Wernau'].some(n=>city.startsWith(n+' ')&&o.value.split(' ')[0]===n))
    if(!match){
     back.click()
     button.textContent='Kein örtlicher Vorgangsbestand verfügbar'
     button.disabled=true
     return
    }
    by('caseReset').click()
    menu.value=match.value
    q.value=term
    q.dispatchEvent(new Event('input',{bubbles:true}))
    q.scrollIntoView({block:'center'})
   }
  }
  add(panel,'small','Die Suche umfasst alle Jahre in '+city+'. Treffer sind mögliche Bezüge und belegen keine Zuordnung.')
  if(note){
   add(panel,'p','Verwaltungsbericht (sinngemäß) · '+note[0])
   source(panel,note[1])
   search(panel,note[2])
  }
  if(projects.length)add(panel,'p',categoryOnly?'Gesamtsumme dieser Auszahlungsart. Einzelmaßnahmen sind hier nicht aufgeschlüsselt.':'Ausgewählte größere Positionen nach Auszahlung. Die Auswahl ist unvollständig und kann Sammelposten enthalten.')
  for(const [title,plan,actual,page,term] of projects){
   const box=add(panel,'div',null,'jaProject')
   add(box,'b',title)
   for(const [key,value] of [['Plan',money(plan)],['Ist',money(actual)],['Ist minus Plan',signed(actual-plan)]]){
    const line=add(box,'div',null,'lineH')
    add(line,'small',key)
    add(line,'strong',value)
   }
   source(box,page)
   rrProjectLink(box,city,title,true)
   search(box,term)
  }
  if(!projects.length||categoryOnly){
   for(const p of rrProjects().filter(p=>p.city===city)){
    rrProjectLink(panel,city,p.title,true)
   }
  }
  if(!projects.length)add(panel,'p','Keine geprüften Plan-Ist-Werte zu Einzelmaßnahmen verfügbar.')
  if(!note)add(panel,'small','Keine gesonderte Verwaltungserläuterung erfasst.')
 }
 function renderInvestments(){
  cards.replaceChildren()
  const percent=(value,base)=>base?(value/base).toLocaleString('de-DE',{style:'percent',minimumFractionDigits:1,maximumFractionDigits:1}):'nicht berechenbar'
  hint.textContent='Die Investitionsquote zeigt den Anteil an den laufenden und investiven Auszahlungen. Die Planumsetzung zeigt, wie viel vom Jahresansatz ausgezahlt wurde. Sie misst keinen Baufortschritt.'
  let places=0,total=0
  for(const city of names){
   if(town.value&&town.value!==city)continue
   const rows=records[city].filter(r=>r.investment&&(!year.value||r.year===Number(year.value))).sort((a,b)=>b.year-a.year)
   if(!rows.length)continue
   places++
   total+=rows.length
   const card=add(cards,'article',null,'rowH')
   add(add(card,'div',null,'lineH'),'b',city)
   investmentRanges(card,rows,percent)
   for(const r of rows){
    const {plan,actual,operating,pages,updated}=r.investment
    const item=add(card,'div',null,'jaPeriod')
    const line=add(item,'div',null,'lineH')
    add(line,'b',String(r.year))
    add(line,'strong','Investitionsquote '+percent(actual,actual+operating))
    const row=(parent,name,value)=>{
     const l=add(parent,'div',null,'lineH')
     add(l,'small',name)
     add(l,'strong',value)
    }
    row(item,'Laufende Auszahlungen',money(operating))
    row(item,'Planumsetzung',percent(actual,plan))
    for(const [label,v] of [[updated?'Fortgeschriebener Ansatz':'Planansatz',plan],['Investiv ausgezahlt',actual]]){
     row(item,label,money(v))
     const bar=add(add(item,'div',null,'trackH'),'i')
     bar.style.width=100*v/Math.max(1,actual,plan)+'%'
     bar.style.background=label==='Investiv ausgezahlt'?'var(--rr-teal)':'#86b7aa'
    }
    row(item,'Ist minus Plan',signed(actual-plan))
    const detail=add(item,'details',null,'hhSources')
    add(detail,'summary','Berechnung und Belegseiten')
    projectDetails(item,city,r)
    row(detail,'Laufende und investive Auszahlungen',money(actual+operating))
    add(detail,'p','Investitionsquote = '+money(actual)+' / '+money(actual+operating)+' · '+percent(actual,actual+operating))
    add(detail,'p',plan?'Planumsetzung = '+money(actual)+' / '+money(plan)+' · '+percent(actual,plan):'Bei einem Ansatz von 0 € ist keine Planumsetzung in Prozent berechenbar.')
    for(const [i,page] of pages.entries()){
     if(i&&page===pages[0])continue
     const label=pages[0]===pages[1]?'Finanzrechnung':i?'Laufende Auszahlungen':'Investitionen'
     const link=add(add(detail,'div'),'a',label+' '+r.year+' · PDF S. '+page+' ↗')
     link.href=r.url+'#page='+page
     link.target='_blank'
     link.rel='noopener noreferrer'
    }
   }
  }
  status.textContent=total?total+(total===1?' Finanzrechnung':' Finanzrechnungen')+' · '+places+(places===1?' Kommune':' Kommunen'):'Für diese Auswahl liegt keine geprüfte Finanzrechnung vor.'
 }
 function render(){
  investmentInfo.hidden=!investing
  for(const p of info.querySelectorAll('p'))if(p!==investmentInfo&&p!==method)p.hidden=investing
  metric.parentElement.hidden=analysing||investing
  year.parentElement.hidden=analysing

  scope.parentElement.hidden=!analysing||!!town.value
  method.hidden=!analysing
  if(investing)return renderInvestments()
  if(analysing)return renderAnalysis()
  const m=Number(metric.value)
  hint.textContent=['Mehrerträge erhöhen das Ergebnis.','Aufwendungen werden als positive Beträge gezeigt. Ein Plus bedeutet höheren Aufwand als geplant.','Ein Plus bedeutet eine Verbesserung gegenüber dem Plan, auch bei einem verbleibenden Defizit.'][m]+' Abweichung = Ist minus Plan.'
  cards.replaceChildren()
  let places=0
  for(const city of names){
   if(town.value&&town.value!==city)continue
   const rows=records[city].filter(r=>!year.value||r.year===Number(year.value)).sort((a,b)=>b.year-a.year)
   if(rows.length)places++
   for(const r of rows){
    const plan=r.plan[m],actual=r.actual[m],delta=actual-plan
    const card=add(cards,'article',null,'rowH')
    const line=add(card,'div',null,'lineH')
    add(line,'b',city+' · '+r.year)
    const pct=m===2?'':' · '+(delta/plan).toLocaleString('de-DE',{style:'percent',maximumFractionDigits:2,signDisplay:'exceptZero'})
    const diff=add(card,'div',null,'lineH')
    add(diff,'small','Abweichung')
    add(diff,'strong',(delta>0?'+':'')+money(delta)+pct)
    const max=Math.max(1,Math.abs(plan),Math.abs(actual))
    for(const [label,v] of [[r.updated?'Fortgeschriebener Ansatz':'Planansatz',plan],['Ist',actual]]){
     const row=add(card,'div',null,'lineH')
     add(row,'small',label)
     add(row,'strong',money(v))
     if(m!==2){
      const bar=add(add(card,'div',null,'trackH'),'i')
      bar.style.width=100*v/max+'%'
      bar.style.background=label==='Ist'?'var(--rr-teal)':'#86b7aa'
     }
    }
    const source=add(card,'details',null,'hhSources')
    add(source,'summary','Quelle und Belegseite')
    const link=add(source,'a','Jahresabschluss '+r.year+' · PDF S. '+r.pages[m]+' ↗')
    link.href=r.url+'#page='+r.pages[m]
    link.target='_blank'
    link.rel='noopener noreferrer'
    add(source,'p',metrics[m]+' · '+(r.scan?'Scan geprüft':'Ergebnisrechnung')+' · Seitenzählung ab Deckblatt')
   }
  }
  const count=cards.childElementCount
  status.textContent=count?count+(count===1?' Abschluss':' Abschlüsse')+' · '+places+(places===1?' Kommune':' Kommunen'):'Für diese Auswahl liegt kein geprüfter Vergleich vor. Bitte ein anderes Jahr wählen.'
 }
 function close(){panel.hidden=true;investmentTab.setAttribute('aria-pressed','false');analysis.setAttribute('aria-pressed','false');tab.setAttribute('aria-pressed','false')}
 tab.onclick=()=>openView(false)
 analysis.onclick=()=>openView(true)
 investmentTab.onclick=()=>openView(false,true)
 function openView(active,investments=false){
  investing=investments
  investmentTab.setAttribute('aria-pressed',String(investing))
  analysing=active
  analysis.setAttribute('aria-pressed',String(active))
  debtView?.(false)
  for(const id of ['hhCompare','hhProfile','hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed','false')
  by('hhRegular').hidden=true
  tab.setAttribute('aria-pressed',String(!active&&!investing))
  panel.hidden=false
  hero.innerHTML='<b>JAHRESABSCHLÜSSE · '+years.at(-1)+'–'+years[0]+'</b><h2>'+(investing?'Wie viel wurde investiert?':active?'Wie fiel das Ergebnis aus?':'Plan und Ist im Vergleich')+'</h2>'+names.length+' Kommunen · Kernhaushalte'
  render()
 }
 if(debtView){debtView.annual=records;by('hhFinance').addEventListener('click',close)}
 by('hhDebt').addEventListener('click',close)
 return close
}
