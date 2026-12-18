// Each record uses one year's own Ergebnisrechnung for both columns.
function setupAnnual(root,by,debtView){
 const records=/*ANNUAL*/{}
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
 const reset=add(grid,'button','Zurücksetzen')
 reset.className='jaReset'
 reset.onclick=()=>{town.value=year.value='';metric.value='1';render()}
 const hint=add(panel,'p',null,'warnH')
 const info=add(panel,'details',null,'hhSources')
 add(info,'summary','Datenabdeckung und Vergleichsgrundlage')
 add(info,'p',years.map(y=>y+' · '+names.filter(n=>records[n].some(r=>r.year===y)).length+' Kommunen').join(' / '))
 add(info,'p','Beide Werte stammen aus dem Jahresabschluss des Kernhaushalts. Ein fortgeschriebener Ansatz enthält Änderungen gegenüber der ursprünglichen Planung. Eigenbetriebe und Zweckverbände sind ausgeschlossen. Fehlende Abschlüsse bleiben offen. Die verfügbaren Kommunen wechseln je Jahr.')
 add(info,'p','Aufwendungen enthalten auch Abschreibungen. Das ordentliche Ergebnis ist die Differenz aus Erträgen und Aufwendungen. Rundungen im Original können bis zu einem Euro ausmachen. Die Unterlagen belegen die Zahlen, der formale Feststellungsbeschluss wurde nicht für alle Abschlüsse geprüft.')
 const status=add(panel,'strong')
 status.setAttribute('role','status')
 const cards=add(panel,'div',null,'hhCards')
 function render(){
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
 function close(){panel.hidden=true;tab.setAttribute('aria-pressed','false')}
 tab.onclick=()=>{
  debtView?.(false)
  for(const id of ['hhCompare','hhProfile','hhTrend','hhAlerts'])by(id).setAttribute('aria-pressed','false')
  by('hhRegular').hidden=true
  tab.setAttribute('aria-pressed','true')
  panel.hidden=false
  hero.innerHTML='<b>JAHRESABSCHLÜSSE · '+years.at(-1)+'–'+years[0]+'</b><h2>Plan und Ist im Vergleich</h2>'+names.length+' Kommunen · Kernhaushalte'
  render()
 }
 by('hhDebt').addEventListener('click',close)
 return close
}
